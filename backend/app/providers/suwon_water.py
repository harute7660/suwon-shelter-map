"""Suwon emergency water facilities (odcloud file-data API). Never invents records."""
import hashlib
import json
import math
from collections import Counter
from dataclasses import dataclass
from datetime import datetime, timezone
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from app.features.facilities import Facility

SOURCE_URL = "https://www.data.go.kr/data/15040646/fileData.do"
ENDPOINT = (
    "https://api.odcloud.kr/api/15040646/v1/"
    "uddi:e7b992ec-7ffc-4d31-96c3-b6a27bc58865"  # 2026-01-07 version
)
PAGE_SIZE = 100
MAX_PAGES = 100
USAGE = {"음용수": "drinking", "생활용수": "domestic"}


class ProviderError(RuntimeError):
    """Safe error text: must never include a request URL, key, or raw provider body."""


@dataclass
class Collection:
    items: list[Facility]
    fetched_at: datetime
    received: int
    excluded: dict[str, int]


def text(row, key):
    value = row.get(key)
    return "" if value is None else str(value).strip()


def normalize(row):
    if not isinstance(row, dict):
        raise ProviderError("급수시설 응답의 항목 형식이 변경되었습니다.")
    name = text(row, "비상급수시설명")
    address = text(row, "도로명주소") or text(row, "지번주소")
    if not name or not address:
        return None, "missing_identity"
    try:
        lat = float(text(row, "위도"))
        lon = float(text(row, "경도"))
    except ValueError:
        return None, "invalid_coordinates"
    if not (math.isfinite(lat) and math.isfinite(lon)
            and 32 <= lat <= 40 and 124 <= lon <= 132):
        return None, "invalid_coordinates"
    # The source has no stable identifier, so derive one from name + address.
    digest = hashlib.sha1(f"{name}|{address}".encode()).hexdigest()[:12]
    return Facility(
        id=f"suwon-water:{digest}", name=name, kind="water",
        location={"latitude": lat, "longitude": lon},
        phone=text(row, "문의연락처") or None,
        address=address,
        water_usage=USAGE.get(text(row, "용도"), "unknown"),
        # The source has no water-quality date or operating status; leave them unset.
    ), None


def fetch_page(key, page):
    query = urlencode({
        "serviceKey": key, "page": page, "perPage": PAGE_SIZE, "returnType": "JSON",
    })
    request = Request(ENDPOINT + "?" + query, headers={"Accept": "application/json"})
    try:
        with urlopen(request, timeout=20) as response:
            raw = response.read(4_000_001)
        if len(raw) > 4_000_000:
            raise ProviderError("급수시설 API 응답이 예상 크기를 초과했습니다.")
        return json.loads(raw)
    except HTTPError as exc:
        raise ProviderError(
            f"급수시설 API HTTP {exc.code}: 인증키·활용승인·호출 한도를 확인하세요."
        ) from None
    except (URLError, TimeoutError, OSError):
        raise ProviderError("급수시설 API 연결에 실패했습니다. 기존 자료는 유지합니다.") from None
    except (ValueError, UnicodeError):
        raise ProviderError(
            "급수시설 API가 JSON 대신 다른 응답을 보냈습니다. 인증을 확인하세요."
        ) from None


def parse_page(payload):
    # odcloud shape: {"totalCount": n, "data": [...]} (differs from the shelter API).
    try:
        total = int(payload["totalCount"])
        rows = payload["data"]
        if not isinstance(rows, list) or total < 0:
            raise ValueError
        return rows, total
    except (KeyError, TypeError, ValueError):
        raise ProviderError("급수시설 API 응답 구조를 확인할 수 없습니다.") from None


def collect_water_facilities(key, fetch=fetch_page):
    if not key or not key.strip():
        raise ProviderError("DATA_GO_KR_SERVICE_KEY가 없습니다. 공공데이터포털에서 발급하세요.")
    key = key.strip()
    collected = {}
    excluded = Counter()
    received = 0
    expected = None
    for page in range(1, MAX_PAGES + 1):
        rows, total = parse_page(fetch(key, page))
        if expected is not None and total != expected:
            raise ProviderError("수집 도중 자료 건수가 변경되었습니다. 다시 수집하세요.")
        expected = total
        if total > MAX_PAGES * PAGE_SIZE or (not rows and received < total):
            raise ProviderError("급수시설 목록을 끝까지 받지 못했습니다. 기존 자료는 유지합니다.")
        for row in rows:
            facility, reason = normalize(row)
            if reason:
                excluded[reason] += 1
            elif facility.id in collected:
                # Same name + address listed twice in the source; keep one.
                excluded["duplicate"] += 1
            else:
                collected[facility.id] = facility
        received += len(rows)
        if received > total:
            raise ProviderError("급수시설 API의 전체 건수와 수신 건수가 다릅니다.")
        if received == total:
            break
    else:
        raise ProviderError("급수시설 API 페이지 제한에 도달했습니다.")
    if not collected:
        raise ProviderError("표시 가능한 급수시설이 0건입니다. 기존 자료를 덮어쓰지 않습니다.")
    return Collection(
        items=sorted(collected.values(), key=lambda x: x.id),
        fetched_at=datetime.now(timezone.utc), received=received, excluded=dict(excluded),
    )