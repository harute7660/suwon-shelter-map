"""MOIS nationwide emergency water facilities (Safety Data Platform). Never invents records."""
import json
import math
from collections import Counter
from dataclasses import dataclass
from datetime import datetime, timezone
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from app.features.facilities import Facility

SOURCE_URL = "https://www.safetydata.go.kr/disaster-data/view?dataSn=89"
ENDPOINT = "https://www.safetydata.go.kr/V2/api/DSSP-IF-00098"
PAGE_SIZE = 100
MAX_PAGES = 900  # Bound a manual refresh, including malformed pagination.
EARTH_RADIUS_M = 6378137.0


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


def mercator_to_wgs84(x, y):
    """Convert Web Mercator (EPSG:3857) metres to longitude/latitude degrees."""
    lon = math.degrees(x / EARTH_RADIUS_M)
    lat = math.degrees(2 * math.atan(math.exp(y / EARTH_RADIUS_M)) - math.pi / 2)
    return lon, lat


def build_address(row):
    region = " ".join(p for p in (text(row, "CTPV_NM"), text(row, "SGG_NM")) if p)
    road, main, sub = text(row, "ROAD_NM"), text(row, "ADDR_MNO"), text(row, "ADDR_SNO")
    if road and main and main != "0":
        number = main if sub in ("", "0") else f"{main}-{sub}"
        return f"{region} {road} {number}".strip()
    # Without a road address, fall back to the administrative area only.
    emd = text(row, "EMD_NM")
    return f"{region} {emd}".strip() if region and emd else ""


def normalize(row):
    if not isinstance(row, dict):
        raise ProviderError("급수시설 응답의 항목 형식이 변경되었습니다.")
    if text(row, "RPRS_ADDR_YN") == "N":
        return None, "non_representative_address"
    number, name = text(row, "FCLT_MNG_NO"), text(row, "HALAREA_NM")
    if not number or not name:
        return None, "missing_identity"
    address = build_address(row)
    if not address:
        return None, "missing_address"
    try:
        lon, lat = mercator_to_wgs84(
            float(text(row, "XMAP_CRTS")), float(text(row, "YMAP_CRTS"))
        )
    except (ValueError, OverflowError):
        return None, "invalid_coordinates"
    if not (math.isfinite(lat) and math.isfinite(lon)
            and 32 <= lat <= 40 and 124 <= lon <= 132):
        return None, "invalid_coordinates"
    return Facility(
        id=f"mois-water:{number}", name=name, kind="water",
        location={"latitude": lat, "longitude": lon}, address=address,
        # The source distinguishes neither drinking/domestic use nor phone numbers.
        water_usage="unknown",
    ), None


def fetch_page(key, page):
    query = urlencode({
        "serviceKey": key, "pageNo": page, "numOfRows": PAGE_SIZE, "returnType": "json",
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
            f"급수시설 API HTTP {exc.code}: 인증키·활용승인·허용 IP·호출 한도를 확인하세요."
        ) from None
    except (URLError, TimeoutError, OSError):
        raise ProviderError("급수시설 API 연결에 실패했습니다. 기존 자료는 유지합니다.") from None
    except (ValueError, UnicodeError):
        raise ProviderError(
            "급수시설 API가 JSON 대신 다른 응답을 보냈습니다. 인증을 확인하세요."
        ) from None


def parse_page(payload, requested_page):
    try:
        if str(payload["header"]["resultCode"]) not in ("0", "00"):
            raise ProviderError(
                "급수시설 API가 오류를 반환했습니다. 인증키·승인·한도를 확인하세요."
            )
        if "pageNo" in payload and int(payload["pageNo"]) != requested_page:
            raise ProviderError("급수시설 API가 요청과 다른 페이지를 반환했습니다.")
        total = int(payload["totalCount"])
        rows = payload.get("body")
        if rows in (None, ""):
            rows = []
        if isinstance(rows, dict):
            rows = [rows]
        if not isinstance(rows, list) or total < 0:
            raise ValueError
        return rows, total
    except (KeyError, TypeError, ValueError):
        raise ProviderError("급수시설 API 응답 구조를 확인할 수 없습니다.") from None


def collect_water_facilities(key, fetch=fetch_page):
    if not key or not key.strip():
        raise ProviderError(
            "SAFETYDATA_WATER_KEY가 없습니다. 재난안전데이터 공유플랫폼에서 발급하세요."
        )
    key = key.strip()
    collected = {}
    excluded = Counter()
    received = 0
    expected = None
    for page in range(1, MAX_PAGES + 1):
        rows, total = parse_page(fetch(key, page), page)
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