from heapq import nsmallest
from math import atan2, cos, radians, sin, sqrt
from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app import db, poi_catalog
from app.common import Point
from app.features.facilities import Facility
from app.features.shelters import Shelter
from app.features.tmap_routes import TmapConfigurationError, TmapRouteError, get_walking_route

DestinationType = Literal["shelter", "facility", "poi"]
# hospital/pharmacy are shop-catalog locations, not emergency-room designations.
DestinationCategory = Literal["shelter", "water", "emergency_medical", "hospital", "pharmacy"]
ROUTABLE_POI_CATEGORIES = frozenset({"hospital", "pharmacy"})


class RouteRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    origin: Point


class WalkingRoute(BaseModel):
    shelter_id: str
    distance_m: float = Field(ge=0)
    duration_s: float = Field(ge=0)
    path: list[Point] = Field(min_length=2)


class DestinationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    origin: Point
    destination_type: DestinationType
    destination_id: str = Field(min_length=1)

    @field_validator("destination_id")
    @classmethod
    def validate_destination_id(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("목적지 ID는 비어 있을 수 없습니다.")
        return value


class DestinationRoute(BaseModel):
    destination_id: str
    destination_name: str
    destination_category: DestinationCategory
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


def find_destination(
    destination_type: DestinationType,
    destination_id: str,
) -> tuple[str, str, DestinationCategory, Point]:
    if destination_type == "poi":
        poi = poi_catalog.find_poi(destination_id)
        # Only medical places are routable; other shop categories are treated as unknown IDs.
        if poi is None or poi.category not in ROUTABLE_POI_CATEGORIES:
            raise HTTPException(
                status_code=404,
                detail="요청한 목적지를 찾을 수 없습니다.",
            )
        return poi.id, poi.name, poi.category, poi.location

    snapshot_kind = "shelters" if destination_type == "shelter" else "facilities"
    snapshot = db.get_snapshot(snapshot_kind)

    if snapshot is None:
        raise HTTPException(
            status_code=503,
            detail="목적지 데이터가 아직 등록되지 않았습니다.",
        )

    item = next(
        (
            row
            for row in snapshot["items"]
            if isinstance(row, dict) and row.get("id") == destination_id
        ),
        None,
    )
    if item is None:
        raise HTTPException(
            status_code=404,
            detail="요청한 목적지를 찾을 수 없습니다.",
        )

    if destination_type == "shelter":
        destination = Shelter.model_validate(item)
        return destination.id, destination.name, "shelter", destination.location

    destination = Facility.model_validate(item)
    return destination.id, destination.name, destination.kind, destination.location


@router.post("/directions", response_model=DestinationRoute)
def route_to_destination(request: DestinationRequest) -> DestinationRoute:
    destination_id, name, category, location = find_destination(
        request.destination_type,
        request.destination_id,
    )

    try:
        result = get_walking_route(
            origin=request.origin,
            destination=location,
        )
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

    return DestinationRoute(
        destination_id=destination_id,
        destination_name=name,
        destination_category=category,
        distance_m=result.distance_m,
        duration_s=result.duration_s,
        path=result.path,
    )
