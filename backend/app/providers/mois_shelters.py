"""MOIS civil-defense shelter API. Never substitutes invented coordinates or records."""
import json
import math
from collections import Counter
from dataclasses import dataclass
from datetime import datetime, timezone
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from app.features.shelters import Shelter

SOURCE_URL = "https://www.data.go.kr/data/15155067/openapi.do"
ENDPOINT = "https://apis.data.go.kr/1741000/civil_defense_shelter_info/info"
PAGE_SIZE = 100
MAX_PAGES = 1000


class ProviderError(RuntimeError):
    """Safe error text: must never include a request URL, key, or raw provider body."""


@dataclass
class Collection:
    items: list[Shelter]
    fetched_at: datetime
    received: int
    excluded: dict[str, int]


def text(row, key):
    value = row.get(key)
    return "" if value is None else str(value).strip()


def normalize(row):
    if not isinstance(row, dict):
        raise ProviderError("대피소 응답의 항목 형식이 변경되었습니다.")
    code = text(row, "OPN_ATMY_GRP_CD")
    if text(row, "RMV_YMD") or text(row, "OPER_STTS") != "사용중":
        return None, "inactive_or_unknown_status"
    address = text(row, "ROAD_NM_WHOL_ADDR") or text(row, "LCTN_WHOL_ADDR")
    if not address:
        return None, "missing_address"
    name, number = text(row, "FCLT_NM"), text(row, "MNG_NO")
    if not name or not number or not code:
        return None, "missing_identity"
    try:
        lat = float(text(row, "LAT_EPSG4326"))
        # LOT_EPST4326 is the field spelling in the provider's published schema.
        lon = float(text(row, "LOT_EPST4326"))
    except ValueError:
        return None, "invalid_coordinates"
    if not (math.isfinite(lat) and math.isfinite(lon)
            and 32 <= lat <= 40 and 124 <= lon <= 132):
        return None, "invalid_coordinates"
    raw_capacity = text(row, "MAX_ACTC_PERNE").replace(",", "")
    capacity = int(raw_capacity) if raw_capacity.isdecimal() else None
    return Shelter(
        id=f"mois:{code}:{number}", name=name, address=address,
        location={"latitude": lat, "longitude": lon}, registered_capacity=capacity,
    ), None


def fetch_page(key, page):
    query = urlencode({
        "serviceKey": key, "pageNo": page, "numOfRows": PAGE_SIZE,
        "returnType": "json",
    })
    request = Request(ENDPOINT + "?" + query, headers={"Accept": "application/json"})
    try:
        with urlopen(request, timeout=20) as response:
            raw = response.read(4_000_001)
        if len(raw) > 4_000_000:
            raise ProviderError("대피소 API 응답이 예상 크기를 초과했습니다.")
        return json.loads(raw)
    except HTTPError as exc:
        raise ProviderError(
            f"대피소 API HTTP {exc.code}: 인증키·활용승인·호출 한도를 확인하세요."
        ) from None
    except (URLError, TimeoutError, OSError):
        raise ProviderError("대피소 API 연결에 실패했습니다. 기존 자료는 유지합니다.") from None
    except (ValueError, UnicodeError):
        raise ProviderError(
            "대피소 API가 JSON 대신 다른 응답을 보냈습니다. 인증을 확인하세요."
        ) from None


def parse_page(payload):
    try:
        response = payload["response"]
        # Reject non-success codes before interpreting the body.
        if str(response["header"]["resultCode"]) not in ("0", "00", "INFO-000"):
            raise ProviderError("대피소 API가 오류를 반환했습니다. 인증키·승인·한도를 확인하세요.")
        body = response["body"]
        total = int(body["totalCount"])
        container = body.get("items")
        rows = container.get("item", []) if isinstance(container, dict) else container
        if rows in (None, ""):
            rows = []
        if isinstance(rows, dict):
            rows = [rows]
        if not isinstance(rows, list) or total < 0:
            raise ValueError
        return rows, total
    except (KeyError, TypeError, ValueError):
        raise ProviderError("대피소 API 응답 구조를 확인할 수 없습니다.") from None


def collect_shelters(key, fetch=fetch_page):
    if not key or not key.strip():
        raise ProviderError("DATA_GO_KR_SERVICE_KEY가 없습니다. 공공데이터포털에서 발급하세요.")
    key = key.strip()
    collected = {}
    excluded = Counter()
    received = 0
    expected = None
    seen = set()
    for page in range(1, MAX_PAGES + 1):
        rows, total = parse_page(fetch(key, page))
        if expected is not None and total != expected:
            raise ProviderError("수집 도중 자료 건수가 변경되었습니다. 다시 수집하세요.")
        expected = total
        if total > MAX_PAGES * PAGE_SIZE or (not rows and received < total):
            raise ProviderError("대피소 목록을 끝까지 받지 못했습니다. 기존 자료는 유지합니다.")
        for row in rows:
            shelter, reason = normalize(row)
            identity = (text(row, "OPN_ATMY_GRP_CD"), text(row, "MNG_NO"))
            if all(identity):
                if identity in seen:
                    raise ProviderError(
                        "대피소 API가 중복 항목을 반환했습니다. 기존 자료는 유지합니다."
                    )
                seen.add(identity)
            if reason:
                excluded[reason] += 1
            else:
                collected[shelter.id] = shelter
        received += len(rows)
        if received > total:
            raise ProviderError("대피소 API의 전체 건수와 수신 건수가 다릅니다.")
        if received == total:
            break
    else:
        raise ProviderError("대피소 API 페이지 제한에 도달했습니다.")
    if not collected:
        raise ProviderError("표시 가능한 대피소가 0건입니다. 기존 자료를 덮어쓰지 않습니다.")
    return Collection(
        items=sorted(collected.values(), key=lambda x: x.id),
        fetched_at=datetime.now(timezone.utc), received=received, excluded=dict(excluded),
    )
