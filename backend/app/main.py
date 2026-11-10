import os
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app import db
from app.bootstrap import seed_missing_datasets
from app.features import facilities, incidents, places, routes, shelters


@asynccontextmanager
async def lifespan(app):
    if os.environ.get("DATABASE_URL"):
        db.initialize()
        if os.environ.get("BOOTSTRAP_PUBLIC_DATA", "true").lower() == "true":
            seed_missing_datasets()
    yield


app = FastAPI(title="수원 대피소 비교 API", version="0.1.0", lifespan=lifespan)
for router in (shelters.router, routes.router, incidents.router, facilities.router, places.router):
    app.include_router(router, prefix="/api")


@app.get("/api/health/live", tags=["health"])
def live():
    return {"status": "ok"}


@app.get("/api/health/ready", tags=["health"])
def ready():
    with db.connection() as conn:
        conn.execute("SELECT 1")
    return {"status": "ready", "database": "connected"}
