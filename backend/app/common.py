from datetime import datetime
from typing import Generic, Literal, TypeVar

from pydantic import BaseModel, ConfigDict, Field


class Point(BaseModel):
    model_config = ConfigDict(extra="forbid")
    longitude: float = Field(ge=-180, le=180)
    latitude: float = Field(ge=-90, le=90)


class Metadata(BaseModel):
    status: Literal["ready", "not_loaded"]
    source_url: str | None = None
    fetched_at: datetime | None = None
    message: str


T = TypeVar("T")


class Dataset(BaseModel, Generic[T]):
    meta: Metadata
    items: list[T]
