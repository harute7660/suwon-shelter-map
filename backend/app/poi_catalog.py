"""Keyless public shop catalog, separate from shelter and water snapshots."""

import gzip
import hashlib
import json
import logging
import math
from datetime import date, datetime
from pathlib import Path
from typing import Literal

from fastapi import HTTPException
from pydantic import BaseModel, Field, TypeAdapter

from app import db
from app.common import Point

BUNDLE_DIR = Path(__file__).resolve().parent.parent / "public_data"
EARTH_RADIUS_M = 6_371_008.8
# The original three categories predate per-category completion markers.
# Only explicitly added categories may be appended to an existing catalog.
ADDITIVE_CATEGORIES = frozenset({"pharmacy", "hospital"})
logger = logging.getLogger(__name__)


class PublicPoi(BaseModel):
    id: str = Field(min_length=1)
    name: str = Field(min_length=1)
    category: Literal["convenience", "supermarket", "fuel", "pharmacy", "hospital"]
    address: str = Field(min_length=1)
    location: Point
    position_note: str | None = None
    source_ids: list[str] = Field(min_length=1)
    subcategory: str | None = None


class PoiMetadata(BaseModel):
    status: Literal["ready"] = "ready"
    source_url: str
    fetched_at: datetime
    data_date: date
    message: str = "공공 상가정보 기준 위치입니다. 실제 점포 위치와 차이가 있을 수 있습니다."


class NearbyPois(BaseModel):
    meta: PoiMetadata
    items: list[PublicPoi]
    total: int = Field(ge=0)


def load_bundle(directory: Path = BUNDLE_DIR):
    """Validate the complete bundle before any database write."""
    manifest = json.loads((directory / "pois-manifest.json").read_text(encoding="utf-8"))
    if manifest["schema_version"] != 1:
        raise ValueError("Unsupported public POI schema")
    payload = (directory / "pois.json.gz").read_bytes()
    if hashlib.sha256(payload).hexdigest() != manifest["sha256"]:
        raise ValueError("Public POI checksum mismatch")
    snapshot = json.loads(gzip.decompress(payload))
    meta = snapshot["meta"]
    for key in ("source_url", "fetched_at", "data_date"):
        if meta[key] != manifest[key]:
            raise ValueError(f"Public POI provenance mismatch: {key}")
    metadata = PoiMetadata.model_validate(meta)
    if metadata.fetched_at.tzinfo is None:
        raise ValueError("Public POI collection date must have a timezone")
    items = TypeAdapter(list[PublicPoi]).validate_python(snapshot["items"])
    if not items or len(items) != manifest["count"]:
        raise ValueError("Public POI record count mismatch")
    if len({item.id for item in items}) != len(items):
        raise ValueError("Duplicate public POI identifiers")
    for item in items:
        lon, lat = item.location.longitude, item.location.latitude
        if not (math.isfinite(lon) and math.isfinite(lat)
                and 124 <= lon <= 132 and 32 <= lat <= 40):
            raise ValueError(f"Public POI coordinate outside South Korea: {item.id}")
        if any(not source_id.strip() for source_id in item.source_ids):
            raise ValueError(f"Empty public POI source identifier: {item.id}")
    return items, metadata


def initialize_catalog():
    with db.connection() as conn:
        # The same transaction lock also protects seeders in other API workers.
        conn.execute("SELECT pg_advisory_xact_lock(20260930, 3)")
        conn.execute("""
            CREATE TABLE IF NOT EXISTS public_poi_metadata (
                singleton BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (singleton),
                source_url TEXT NOT NULL,
                fetched_at TIMESTAMPTZ NOT NULL,
                data_date DATE NOT NULL,
                record_count INTEGER NOT NULL CHECK (record_count > 0)
            )
        """)
        conn.execute("""
            CREATE TABLE IF NOT EXISTS public_pois (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                category TEXT NOT NULL CONSTRAINT public_pois_category_check CHECK (
                    category IN ('convenience', 'supermarket', 'fuel', 'pharmacy', 'hospital')
                ),
                address TEXT NOT NULL,
                longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN 124 AND 132),
                latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN 32 AND 40),
                position_note TEXT,
                source_ids TEXT[] NOT NULL,
                subcategory TEXT
            )
        """)
        conn.execute("ALTER TABLE public_pois ADD COLUMN IF NOT EXISTS subcategory TEXT")
        # Existing installations retain an older category CHECK constraint.
        # DDL is transactional and protected by the same lock as catalog seeding.
        conn.execute("""
            ALTER TABLE public_pois DROP CONSTRAINT IF EXISTS public_pois_category_check
        """)
        conn.execute("""
            ALTER TABLE public_pois ADD CONSTRAINT public_pois_category_check
            CHECK (category IN ('convenience', 'supermarket', 'fuel', 'pharmacy', 'hospital'))
        """)
        conn.execute("""
            CREATE TABLE IF NOT EXISTS public_poi_seeded_categories (
                category TEXT PRIMARY KEY,
                source_url TEXT NOT NULL,
                fetched_at TIMESTAMPTZ NOT NULL,
                data_date DATE NOT NULL,
                record_count INTEGER NOT NULL CHECK (record_count >= 0)
            )
        """)
        conn.execute("""
            CREATE INDEX IF NOT EXISTS public_pois_lon_lat_idx
            ON public_pois (longitude, latitude)
        """)
        conn.execute("""
            CREATE INDEX IF NOT EXISTS public_pois_lat_idx ON public_pois (latitude)
        """)


def copy_items(conn, statement: str, items: list[PublicPoi]):
    with conn.cursor() as cursor:
        with cursor.copy(statement) as copy:
            for item in items:
                copy.write_row((
                    item.id, item.name, item.category, item.address,
                    item.location.longitude, item.location.latitude,
                    item.position_note, item.source_ids, item.subcategory,
                ))


def mark_seeded_categories(conn, categories: set[str], metadata: PoiMetadata):
    for category in sorted(categories):
        # Counts describe the actual catalog, including retained existing rows.
        conn.execute("""
            INSERT INTO public_poi_seeded_categories
            (category, source_url, fetched_at, data_date, record_count)
            SELECT %s, %s, %s, %s, COUNT(*) FROM public_pois WHERE category = %s
            ON CONFLICT (category) DO NOTHING
        """, (category, metadata.source_url, metadata.fetched_at, metadata.data_date, category))


def append_missing_categories(conn, existing_metadata, directory: Path) -> int:
    completed = {
        row["category"] for row in conn.execute(
            "SELECT category FROM public_poi_seeded_categories"
        ).fetchall()
    }
    pending = ADDITIVE_CATEGORIES - completed
    if not pending:
        return 0
    items, metadata = load_bundle(directory)
    existing = PoiMetadata.model_validate(existing_metadata)
    provenance = ("source_url", "fetched_at", "data_date")
    if any(getattr(existing, key) != getattr(metadata, key) for key in provenance):
        logger.warning(
            "Skipping bundled categories: existing catalog provenance differs; "
            "existing records and metadata have been preserved"
        )
        return 0
    additions = [item for item in items if item.category in pending]
    if not additions:
        return 0
    conn.execute("""
        CREATE TEMP TABLE public_poi_seed_staging
        (LIKE public_pois INCLUDING DEFAULTS) ON COMMIT DROP
    """)
    copy_items(conn, """
        COPY public_poi_seed_staging
        (id, name, category, address, longitude, latitude, position_note, source_ids, subcategory)
        FROM STDIN
    """, additions)
    inserted = conn.execute("""
        INSERT INTO public_pois
        (id, name, category, address, longitude, latitude, position_note, source_ids, subcategory)
        SELECT id, name, category, address, longitude, latitude, position_note, source_ids,
               subcategory
        FROM public_poi_seed_staging
        ON CONFLICT (id) DO NOTHING
    """).rowcount
    mark_seeded_categories(conn, {item.category for item in additions}, metadata)
    conn.execute("""
        UPDATE public_poi_metadata SET record_count = (SELECT COUNT(*) FROM public_pois)
        WHERE singleton = TRUE
    """)
    logger.info(
        "Added %d bundled POIs in %s; retained %d existing identifiers",
        inserted, sorted({item.category for item in additions}), len(additions) - inserted,
    )
    return inserted


def seed_missing_catalog(directory: Path = BUNDLE_DIR) -> int:
    """Seed missing categories atomically, appending to matching older catalogs only."""
    with db.connection() as conn:
        conn.execute("SELECT pg_advisory_xact_lock(20260930, 3)")
        existing = conn.execute("""
            SELECT source_url, fetched_at, data_date FROM public_poi_metadata
        """).fetchone()
        if existing is not None:
            return append_missing_categories(conn, existing, directory)
        if conn.execute("SELECT id FROM public_pois LIMIT 1").fetchone() is not None:
            raise ValueError("Public POIs exist without metadata; refusing to overwrite")
        items, metadata = load_bundle(directory)
        copy_items(conn, """
            COPY public_pois
            (id, name, category, address, longitude, latitude, position_note,
             source_ids, subcategory)
            FROM STDIN
        """, items)
        conn.execute("""
            INSERT INTO public_poi_metadata
            (singleton, source_url, fetched_at, data_date, record_count)
            VALUES (TRUE, %s, %s, %s, %s)
        """, (metadata.source_url, metadata.fetched_at, metadata.data_date, len(items)))
        mark_seeded_categories(conn, {item.category for item in items}, metadata)
        logger.info("Loaded %d bundled public POIs (%s)", len(items), metadata.data_date)
        return len(items)


def distance_m(longitude: float, latitude: float, other_lon: float, other_lat: float) -> float:
    p1, p2 = math.radians(latitude), math.radians(other_lat)
    dy = p2 - p1
    dx = math.radians(other_lon - longitude)
    haversine = math.sin(dy / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dx / 2) ** 2
    return 2 * EARTH_RADIUS_M * math.asin(math.sqrt(min(1.0, max(0.0, haversine))))


def poi_from_row(row) -> PublicPoi:
    return PublicPoi(
        id=row["id"], name=row["name"], category=row["category"],
        address=row["address"], position_note=row["position_note"],
        source_ids=row["source_ids"], subcategory=row.get("subcategory"),
        location=Point(longitude=row["longitude"], latitude=row["latitude"]),
    )


def select_within_radius(rows, longitude: float, latitude: float, radius_m: int):
    selected = []
    for row in rows:
        distance = distance_m(longitude, latitude, row["longitude"], row["latitude"])
        if distance <= radius_m:
            item = poi_from_row(row)
            selected.append((distance, item.id, item))
    selected.sort(key=lambda entry: (entry[0], entry[1]))
    return [entry[2] for entry in selected]


def nearby_pois(longitude: float, latitude: float, radius_m: int) -> NearbyPois:
    # A spherical bounding box encloses the circle, including its edge points.
    angle = radius_m / EARTH_RADIUS_M
    delta_lat = math.degrees(angle)
    delta_lon = math.degrees(math.asin(math.sin(angle) / math.cos(math.radians(latitude))))
    with db.connection() as conn:
        metadata = conn.execute("""
            SELECT source_url, fetched_at, data_date FROM public_poi_metadata
        """).fetchone()
        if metadata is None:
            raise HTTPException(503, "공공 상가정보를 아직 불러오지 않았습니다.")
        rows = conn.execute("""
            SELECT id, name, category, address, longitude, latitude, position_note, source_ids,
                   subcategory
            FROM public_pois
            WHERE longitude BETWEEN %s AND %s AND latitude BETWEEN %s AND %s
        """, (longitude - delta_lon, longitude + delta_lon,
              latitude - delta_lat, latitude + delta_lat)).fetchall()
    items = select_within_radius(rows, longitude, latitude, radius_m)
    return NearbyPois(meta=PoiMetadata.model_validate(metadata), items=items, total=len(items))


def find_poi(poi_id: str) -> PublicPoi | None:
    """Look up one catalog entry by ID; 503 when the catalog itself is not loaded."""
    with db.connection() as conn:
        if conn.execute("SELECT 1 FROM public_poi_metadata").fetchone() is None:
            raise HTTPException(503, "공공 상가정보를 아직 불러오지 않았습니다.")
        row = conn.execute("""
            SELECT id, name, category, address, longitude, latitude, position_note, source_ids,
                   subcategory
            FROM public_pois
            WHERE id = %s
        """, (poi_id,)).fetchone()
    return poi_from_row(row) if row is not None else None
