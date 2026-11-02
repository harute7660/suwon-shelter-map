from datetime import datetime
from typing import Literal

from fastapi import APIRouter
from pydantic import BaseModel, Field

from app.common import Dataset, Point
from app.datasets import read_dataset


class Incident(BaseModel):
    id: str = Field(min_length=1)
    title: str
    kind: Literal["accident", "construction", "control", "other"]
    location: Point
    updated_at: datetime | None = None


router = APIRouter(prefix="/incidents", tags=["incidents"])


@router.get("", response_model=Dataset[Incident])
def list_incidents():
    return read_dataset("incidents", Incident)
