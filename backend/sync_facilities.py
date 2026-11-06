"""Fetch nationwide emergency water facilities and atomically replace the database snapshot."""
import argparse
import json
import os

from fastapi import HTTPException

from app import db
from app.providers.mois_water import SOURCE_URL, ProviderError, collect_water_facilities


def synchronize(key):
    # Fetch and validate every page before touching the saved snapshot.
    result = collect_water_facilities(key)
    db.initialize()
    db.save_snapshot(
        "facilities", [x.model_dump(mode="json") for x in result.items],
        SOURCE_URL, result.fetched_at,
    )
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--check-only", action="store_true", help="API 검증만 하고 DB에 저장하지 않음"
    )
    args = parser.parse_args()
    key = os.environ.get("DATA_GO_KR_SERVICE_KEY", "")
    try:
        result = collect_water_facilities(key) if args.check_only else synchronize(key)
    except (ProviderError, HTTPException) as exc:
        parser.exit(1, f"수집 실패: {exc.detail if isinstance(exc, HTTPException) else exc}\n")
    print(json.dumps({
        "saved": not args.check_only, "received": result.received,
        "mapped": len(result.items), "excluded": result.excluded,
        "fetched_at": result.fetched_at.isoformat(), "source": SOURCE_URL,
    }, ensure_ascii=False))


if __name__ == "__main__":
    main()