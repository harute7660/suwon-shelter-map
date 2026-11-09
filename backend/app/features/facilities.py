from datetime import date
from typing import Literal

from fastapi import APIRouter
from pydantic import BaseModel, Field

from app.common import Dataset, Point
from app.datasets import read_dataset


class Facility(BaseModel):
    id: str = Field(min_length=1)
    name: str
    kind: Literal["water", "emergency_medical"]
    location: Point
    phone: str | None = None
    address: str = ""
    water_usage: Literal["drinking", "domestic", "unknown"] = "unknown"
    water_quality_checked_at: date | None = None
    # Registration is not evidence of current availability or water safety.
    operating_status: str | None = None


router = APIRouter(prefix="/facilities", tags=["facilities"])


@router.get("", response_model=Dataset[Facility])
def list_facilities():
    return read_dataset("facilities", Facility)
