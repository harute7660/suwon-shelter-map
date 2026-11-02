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


router = APIRouter(prefix="/facilities", tags=["facilities"])


@router.get("", response_model=Dataset[Facility])
def list_facilities():
    return read_dataset("facilities", Facility)
