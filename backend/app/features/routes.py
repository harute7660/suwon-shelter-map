from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, field_validator

from app import db
from app.common import Point
from app.features.shelters import Shelter
from app.features.tmap_routes import TmapRouteError, get_walking_route


class RouteRequest(BaseModel):
    origin: Point
    shelter_ids: list[str] = Field(min_length=1, max_length=3)

    @field_validator("shelter_ids")
    @classmethod
    def validate_shelter_ids(cls, value: list[str]) -> list[str]:
        if len(value) != len(set(value)):
            raise ValueError("대피소 ID는 중복될 수 없습니다.")
        if any(not shelter_id.strip() for shelter_id in value):
            raise ValueError("대피소 ID는 비어 있을 수 없습니다.")
        return value


class WalkingRoute(BaseModel):
    shelter_id: str
    distance_m: float = Field(ge=0)
    duration_s: float = Field(ge=0)
    path: list[Point] = Field(min_length=2)


router = APIRouter(prefix="/routes", tags=["routes"])


@router.post("/compare", response_model=list[WalkingRoute])
def compare_routes(request: RouteRequest) -> list[WalkingRoute]:
    snapshot = db.get_snapshot("shelters")
    if snapshot is None:
        raise HTTPException(
            status_code=503,
            detail="대피소 데이터가 아직 등록되지 않았습니다.",
        )

    shelters = [Shelter.model_validate(item) for item in snapshot["items"]]
    shelters_by_id = {shelter.id: shelter for shelter in shelters}

    missing_ids = [
        shelter_id
        for shelter_id in request.shelter_ids
        if shelter_id not in shelters_by_id
    ]
    if missing_ids:
        raise HTTPException(
            status_code=404,
            detail="요청한 대피소를 찾을 수 없습니다.",
        )

    try:
        routes = []
        for shelter_id in request.shelter_ids:
            result = get_walking_route(
                origin=request.origin,
                destination=shelters_by_id[shelter_id].location,
            )
            routes.append(
                WalkingRoute(
                    shelter_id=shelter_id,
                    distance_m=result.distance_m,
                    duration_s=result.duration_s,
                    path=result.path,
                )
            )
        return routes
    except TmapRouteError as exc:
        raise HTTPException(
            status_code=502,
            detail="TMAP 보행 경로를 가져오지 못했습니다.",
        ) from exc
