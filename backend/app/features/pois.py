from fastapi import APIRouter, Query

from app import poi_catalog
from app.poi_catalog import NearbyPois

router = APIRouter(prefix="/pois", tags=["pois"])


@router.get("", response_model=NearbyPois)
def list_nearby_pois(
    longitude: float = Query(ge=124, le=132, allow_inf_nan=False),
    latitude: float = Query(ge=32, le=40, allow_inf_nan=False),
    radius_m: int = Query(default=2000, ge=1, le=5000),
):
    return poi_catalog.nearby_pois(longitude, latitude, radius_m)
