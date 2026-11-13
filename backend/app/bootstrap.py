"""Load bundled real public data into missing DB datasets, without network requests."""
import gzip
import hashlib
import json
import logging
from datetime import datetime
from pathlib import Path

from pydantic import TypeAdapter

from app import db
from app.features.facilities import Facility
from app.features.shelters import Shelter

BUNDLE_DIR = Path(__file__).resolve().parent.parent / "public_data"
MODELS = {"shelters": Shelter, "facilities": Facility}
logger = logging.getLogger(__name__)


def load_bundle(kind: str, directory: Path = BUNDLE_DIR):
    """Validate metadata, checksum and every record before writing anything."""
    if kind not in MODELS:
        raise ValueError("Unsupported public dataset")
    manifest = json.loads((directory / "manifest.json").read_text(encoding="utf-8"))
    if manifest["schema_version"] != 1:
        raise ValueError("Unsupported public data schema")
    entry = manifest["datasets"][kind]
    payload = (directory / f"{kind}.json.gz").read_bytes()
    if hashlib.sha256(payload).hexdigest() != entry["sha256"]:
        raise ValueError(f"Public data checksum mismatch: {kind}")
    snapshot = json.loads(gzip.decompress(payload))
    meta = snapshot["meta"]
    if meta["source_url"] != entry["source_url"] or meta["fetched_at"] != entry["fetched_at"]:
        raise ValueError(f"Public data provenance mismatch: {kind}")
    fetched_at = datetime.fromisoformat(meta["fetched_at"])
    if fetched_at.tzinfo is None:
        raise ValueError("Public data requires a timezone-aware collection date")
    models = TypeAdapter(list[MODELS[kind]]).validate_python(snapshot["items"])
    if not models or len(models) != entry["count"] or len({x.id for x in models}) != len(models):
        raise ValueError(f"Public data record count or identifiers are invalid: {kind}")
    return [x.model_dump(mode="json") for x in models], meta["source_url"], fetched_at


def seed_missing_datasets(directory: Path = BUNDLE_DIR) -> dict[str, int]:
    missing = MODELS.keys() - db.snapshot_kinds()
    # Read and validate all required bundles first. Existing data is never replaced.
    bundles = {kind: load_bundle(kind, directory) for kind in sorted(missing)}
    seeded = {}
    for kind, (items, source, timestamp) in bundles.items():
        if db.insert_snapshot_if_missing(kind, items, source, timestamp):
            seeded[kind] = len(items)
            logger.info("Loaded public dataset %s: %d records (%s)", kind, len(items), timestamp)
    return seeded
