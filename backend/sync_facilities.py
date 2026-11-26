"""Fetch nationwide emergency water facilities and atomically replace the database snapshot."""
import argparse
import json
import os

from fastapi import HTTPException
from psycopg.types.json import Jsonb

from app import db
from app.providers.mois_water import SOURCE_URL, ProviderError, collect_water_facilities


def synchronize(key):
    # Fetch and validate every page before touching the saved snapshot.
    result = collect_water_facilities(key)
    db.initialize()
    # facilities has one source/date for the whole snapshot. Never replace a
    # mixed dataset with the water provider's rows or relabel medical data.
    with db.connection() as conn:
        change = conn.execute(
            """INSERT INTO dataset_snapshots(kind, items, source_url, fetched_at)
               VALUES ('facilities', %s, %s, %s)
               ON CONFLICT (kind) DO UPDATE SET items = EXCLUDED.items,
                   source_url = EXCLUDED.source_url, fetched_at = EXCLUDED.fetched_at
               WHERE dataset_snapshots.fetched_at <= EXCLUDED.fetched_at
                   AND NOT EXISTS (
                       SELECT 1 FROM jsonb_array_elements(dataset_snapshots.items) AS item
                       WHERE item->>'kind' IS DISTINCT FROM 'water'
                   )""",
            (Jsonb([item.model_dump(mode="json") for item in result.items]),
             SOURCE_URL, result.fetched_at),
        )
        if change.rowcount == 0:
            raise ProviderError(
                "기존 자료가 더 최신이거나 다른 종류의 시설이 있어 갱신하지 않았습니다."
            )
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--check-only", action="store_true", help="API 검증만 하고 DB에 저장하지 않음"
    )
    args = parser.parse_args()
    key = os.environ.get("SAFETYDATA_WATER_KEY", "")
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