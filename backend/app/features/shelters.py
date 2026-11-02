from fastapi import APIRouter
from pydantic import BaseModel, Field

from app.common import Dataset, Point
from app.datasets import read_dataset


class Shelter(BaseModel):
    id: str = Field(min_length=1)
    name: str = Field(min_length=1)
    location: Point
    address: str
    registered_capacity: int | None = Field(default=None, ge=0)


router = APIRouter(prefix="/shelters", tags=["shelters"])


@router.get("", response_model=Dataset[Shelter])
def list_shelters():
    return read_dataset("shelters", Shelter)
