"""Import normalized, real public data from stdin. No external requests or sample data."""
import argparse
import json
import sys
from datetime import datetime

from psycopg.types.json import Jsonb
from pydantic import TypeAdapter

from app import db
from app.features.facilities import Facility
from app.features.incidents import Incident
from app.features.shelters import Shelter

MODELS = {"shelters": Shelter, "incidents": Incident, "facilities": Facility}


def validate_items(kind, raw):
    items = TypeAdapter(list[MODELS[kind]]).validate_python(raw)
    if len({item.id for item in items}) != len(items):
        raise ValueError("중복 ID가 있습니다.")
    return [item.model_dump(mode="json") for item in items]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("kind", choices=MODELS)
    parser.add_argument("--source-url", required=True)
    parser.add_argument("--fetched-at", required=True, help="실제 수집 시각 ISO 8601 + timezone")
    args = parser.parse_args()
    if not args.source_url.startswith(("https://", "http://")):
        parser.error("공공데이터 출처 URL이 필요합니다.")
    timestamp = datetime.fromisoformat(args.fetched_at)
    if timestamp.tzinfo is None:
        parser.error("수집 시각에는 +09:00 또는 Z 등 시간대를 넣으세요.")
    items = validate_items(args.kind, json.load(sys.stdin))
    db.initialize()
    with db.connection() as conn:
        conn.execute(
            """INSERT INTO dataset_snapshots (kind, items, source_url, fetched_at)
               VALUES (%s, %s, %s, %s) ON CONFLICT (kind) DO UPDATE SET
               items=EXCLUDED.items, source_url=EXCLUDED.source_url,
               fetched_at=EXCLUDED.fetched_at""",
            (args.kind, Jsonb(items), args.source_url, timestamp),
        )
    print(f"{args.kind}: {len(items)}건 저장 완료")


if __name__ == "__main__":
    main()
