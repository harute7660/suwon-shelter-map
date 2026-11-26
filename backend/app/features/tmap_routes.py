import json
import os
from dataclasses import dataclass
from math import isfinite
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from app.common import Point

TMAP_PEDESTRIAN_URL = "https://apis.openapi.sk.com/tmap/routes/pedestrian"


class TmapRouteError(Exception):
    """TMAP 요청 또는 응답을 처리할 수 없을 때 발생합니다."""


class TmapConfigurationError(TmapRouteError):
    """TMAP 서비스 키가 아직 설정되지 않았습니다."""


@dataclass(frozen=True)
class TmapRouteResult:
    distance_m: float
    duration_s: float
    path: list[Point]


def _line_coordinates(geometry: dict) -> list[list[float]]:
    geometry_type = geometry.get("type")
    coordinates = geometry.get("coordinates", [])

    if geometry_type == "LineString":
        return coordinates
    if geometry_type == "MultiLineString":
        return [coordinate for line in coordinates for coordinate in line]
    return []


def get_walking_route(origin: Point, destination: Point) -> TmapRouteResult:
    app_key = os.environ.get("TMAP_API_KEY", "").strip()
    if not app_key:
        raise TmapConfigurationError("TMAP_API_KEY가 설정되지 않았습니다.")

    payload = {
        "startX": f"{origin.longitude:.7f}",
        "startY": f"{origin.latitude:.7f}",
        "endX": f"{destination.longitude:.7f}",
        "endY": f"{destination.latitude:.7f}",
        "startName": "출발지",
        "endName": "도착지",
        "reqCoordType": "WGS84GEO",
        "resCoordType": "WGS84GEO",
        "searchOption": "0",
    }
    url = f"{TMAP_PEDESTRIAN_URL}?{urlencode({'version': 1, 'format': 'json'})}"
    request = Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "appKey": app_key,
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
        method="POST",
    )

    try:
        with urlopen(request, timeout=15) as response:
            data = json.loads(response.read().decode("utf-8"))
    except (HTTPError, URLError, TimeoutError, UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise TmapRouteError("TMAP 요청에 실패했습니다.") from exc

    try:
        features = data["features"]
        total_properties = next(
            feature["properties"]
            for feature in features
            if "totalDistance" in feature.get("properties", {})
            and "totalTime" in feature.get("properties", {})
        )

        path: list[Point] = []
        for feature in features:
            geometry = feature.get("geometry", {})
            for longitude, latitude in _line_coordinates(geometry):
                point = Point(longitude=longitude, latitude=latitude)
                if not path or point != path[-1]:
                    path.append(point)

        if len(path) < 2:
            raise ValueError("TMAP 응답에 경로 선형 좌표가 없습니다.")

        distance = float(total_properties["totalDistance"])
        duration = float(total_properties["totalTime"])
        if not all(isfinite(value) and value >= 0 for value in (distance, duration)):
            raise ValueError("TMAP 거리 또는 시간이 유효하지 않습니다.")
        return TmapRouteResult(distance_m=distance, duration_s=duration, path=path)
    except (AttributeError, KeyError, StopIteration, TypeError, ValueError) as exc:
        raise TmapRouteError("TMAP 응답에서 경로 정보를 확인할 수 없습니다.") from exc
