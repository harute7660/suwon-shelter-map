from heapq import nsmallest
from math import atan2, cos, radians, sin, sqrt

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field

from app import db
from app.common import Point
from app.features.shelters import Shelter
from app.features.tmap_routes import TmapConfigurationError, TmapRouteError, get_walking_route


class RouteRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    origin: Point


class WalkingRoute(BaseModel):
    shelter_id: str
    distance_m: float = Field(ge=0)
    duration_s: float = Field(ge=0)
    path: list[Point] = Field(min_length=2)


router = APIRouter(prefix="/routes", tags=["routes"])


def straight_distance_m(origin: Point, destination: Point) -> float:
    """Great-circle distance for selecting candidates, never walking time."""
    latitude_delta = radians(destination.latitude - origin.latitude)
    longitude_delta = radians(destination.longitude - origin.longitude)
    a = (
        sin(latitude_delta / 2) ** 2
        + cos(radians(origin.latitude)) * cos(radians(destination.latitude))
        * sin(longitude_delta / 2) ** 2
    )
    a = min(1.0, max(0.0, a))
    return 6371008.8 * 2 * atan2(sqrt(a), sqrt(1 - a))


@router.post("/compare", response_model=list[WalkingRoute])
def compare_routes(request: RouteRequest) -> list[WalkingRoute]:
    snapshot = db.get_snapshot("shelters")
    if snapshot is None:
        raise HTTPException(
            status_code=503,
            detail="대피소 데이터가 아직 등록되지 않았습니다.",
        )

    shelters = [Shelter.model_validate(item) for item in snapshot["items"]]
    candidates = nsmallest(
        3, shelters,
        key=lambda shelter: (
            straight_distance_m(request.origin, shelter.location), shelter.id,
        ),
    )

    try:
        routes = []
        for shelter in candidates:
            result = get_walking_route(
                origin=request.origin,
                destination=shelter.location,
            )
            routes.append(
                WalkingRoute(
                    shelter_id=shelter.id,
                    distance_m=result.distance_m,
                    duration_s=result.duration_s,
                    path=result.path,
                )
            )
        return routes
    except TmapConfigurationError as exc:
        raise HTTPException(
            status_code=503,
            detail="도보 경로 서비스가 아직 준비되지 않았습니다. 잠시 후 다시 시도해 주세요.",
        ) from exc
    except TmapRouteError as exc:
        raise HTTPException(
            status_code=502,
            detail="TMAP 보행 경로를 가져오지 못했습니다.",
        ) from exc
