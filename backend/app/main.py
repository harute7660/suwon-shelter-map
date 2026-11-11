import os
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app import db, poi_catalog
from app.bootstrap import seed_missing_datasets
from app.features import facilities, incidents, places, pois, routes, shelters


@asynccontextmanager
async def lifespan(app):
    if os.environ.get("DATABASE_URL"):
        db.initialize()
        poi_catalog.initialize_catalog()
        if os.environ.get("BOOTSTRAP_PUBLIC_DATA", "true").lower() == "true":
            seed_missing_datasets()
            poi_catalog.seed_missing_catalog()
    yield


app = FastAPI(title="수원 대피소 비교 API", version="0.1.0", lifespan=lifespan)
for router in (
    shelters.router, routes.router, incidents.router, facilities.router, places.router, pois.router,
):
    app.include_router(router, prefix="/api")


@app.get("/api/health/live", tags=["health"])
def live():
    return {"status": "ok"}


@app.get("/api/health/ready", tags=["health"])
def ready():
    with db.connection() as conn:
        conn.execute("SELECT 1")
    return {"status": "ready", "database": "connected"}
