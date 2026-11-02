from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, field_validator

from app.common import Point


class RouteRequest(BaseModel):
    origin: Point
    shelter_ids: list[str] = Field(min_length=1, max_length=3)

    @field_validator("shelter_ids")
    @classmethod
    def unique_ids(cls, value):
        if len(value) != len(set(value)) or any(not item.strip() for item in value):
            raise ValueError("대피소 ID는 비어 있지 않아야 하고 중복될 수 없습니다.")
        return value


class WalkingRoute(BaseModel):
    shelter_id: str
    distance_m: float = Field(ge=0)
    duration_s: float = Field(ge=0)
    path: list[Point] = Field(min_length=2)


router = APIRouter(prefix="/routes", tags=["routes"])


@router.post("/compare", response_model=list[WalkingRoute])
def compare_routes(request: RouteRequest):
    # Replace with a backend-only TMAP adapter. Never estimate walking time from straight distance.
    raise HTTPException(501, "TMAP 도보 경로 연동 전입니다. 예상시간을 임의로 만들지 않습니다.")
