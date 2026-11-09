"""On-demand place lookup for the location picker; never reverse-geocodes GPS."""
import json
import math
import os
import threading
import time
from collections import OrderedDict
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, model_validator

from app.common import Point

router = APIRouter(prefix="/places", tags=["places"])
_lock = threading.Lock()
_cache = OrderedDict()
_next_request = 0.0


class PlaceSearch(BaseModel):
    query: str = Field(min_length=2, max_length=100)
    west: float = Field(ge=124, le=132.3)
    south: float = Field(ge=32.5, le=39)
    east: float = Field(ge=124, le=132.3)
    north: float = Field(ge=32.5, le=39)

    @model_validator(mode="after")
    def validate_bounds(self):
        self.query = self.query.strip()
        if len(self.query) < 2 or self.west >= self.east or self.south >= self.north:
            raise ValueError("검색어 또는 검색 범위를 확인해 주세요.")
        return self


class Place(BaseModel):
    id: str
    name: str
    address: str
    location: Point
    kind: str


class PlaceResults(BaseModel):
    items: list[Place]
    attribution: str = "© OpenStreetMap contributors"
    attribution_url: str = "https://www.openstreetmap.org/copyright"


def parse_places(data, search):
    result = []
    seen = set()
    for feature in data.get("features", [])[:20]:
        try:
            props = feature["properties"]
            coords = feature["geometry"]["coordinates"]
            lon, lat = float(coords[0]), float(coords[1])
            if (feature["geometry"]["type"] != "Point"
                    or props.get("countrycode", "").upper() != "KR"
                    or not math.isfinite(lon) or not math.isfinite(lat)
                    or not search.west <= lon <= search.east
                    or not search.south <= lat <= search.north):
                continue
            name = str(props.get("name") or props.get("street") or "").strip()[:200]
            if not name:
                continue
            key = (name, round(lon, 6), round(lat, 6))
            if key in seen:
                continue
            seen.add(key)
            parts = [str(props[k]) for k in
                     ("state", "city", "district", "locality", "street", "housenumber")
                     if props.get(k)]
            address = " ".join(dict.fromkeys(parts))[:400] or "상세 주소 미제공"
            kind = "지도 장소"
            if props.get("osm_key") == "building":
                kind = "건물"
            elif props.get("osm_value") == "bus_stop":
                kind = "버스 정류장"
            result.append(Place(
                id=f"osm:{props['osm_type']}:{props['osm_id']}", name=name,
                address=address, location=Point(longitude=lon, latitude=lat), kind=kind,
            ))
        except (KeyError, TypeError, ValueError, IndexError):
            continue
    return PlaceResults(items=result[:8])


@router.post("/search", response_model=PlaceResults)
def search_places(search: PlaceSearch):
    global _next_request
    base = os.environ.get("PLACE_SEARCH_URL", "https://photon.komoot.io/api/").strip()
    if not base:
        raise HTTPException(
            503, "장소 검색이 꺼져 있습니다. 등록시설 건물이나 지도를 선택해 주세요."
        )
    key = (base, search.query.casefold(), search.west, search.south, search.east, search.north)
    if not _lock.acquire(blocking=False):
        raise HTTPException(429, "장소 검색 중입니다. 잠시 후 다시 검색해 주세요.")
    try:
        now = time.monotonic()
        cached = _cache.get(key)
        if cached and now - cached[0] < 3600:
            _cache.move_to_end(key)
            return cached[1]
        if now < _next_request:
            raise HTTPException(429, "검색 간격이 너무 짧습니다. 잠시 후 다시 검색해 주세요.")
        _next_request = now + 1.1
        params = urlencode({
            "q": search.query, "limit": 8, "countrycode": "KR",
            "bbox": f"{search.west},{search.south},{search.east},{search.north}",
        })
        request = Request(base + "?" + params, headers={
            "User-Agent": "ShelterMapCourseProject/0.1 "
                          "(https://github.com/harute7660/suwon-shelter-map)",
            "Accept": "application/json",
        })
        try:
            with urlopen(request, timeout=8) as response:
                raw = response.read(1_000_001)
            if len(raw) > 1_000_000:
                raise ValueError("oversized response")
            result = parse_places(json.loads(raw), search)
        except (HTTPError, URLError, TimeoutError, OSError, ValueError, AttributeError) as exc:
            raise HTTPException(503, "외부 장소 검색에 연결하지 못했습니다. "
                                "등록시설 건물이나 지도에서 위치를 선택해 주세요.") from exc
        _cache[key] = (time.monotonic(), result)
        _cache.move_to_end(key)
        while len(_cache) > 256:
            _cache.popitem(last=False)
        return result
    finally:
        _lock.release()
