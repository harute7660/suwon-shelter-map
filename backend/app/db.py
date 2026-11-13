import os
from contextlib import contextmanager

import psycopg
from fastapi import HTTPException
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb


@contextmanager
def connection():
    url = os.environ.get("DATABASE_URL")
    if not url:
        raise HTTPException(503, "DATABASE_URL이 설정되지 않았습니다.")
    try:
        with psycopg.connect(url, connect_timeout=3, row_factory=dict_row) as conn:
            yield conn
    except psycopg.Error as exc:
        raise HTTPException(503, "데이터베이스에 연결할 수 없습니다.") from exc


def initialize():
    with connection() as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS dataset_snapshots (
                kind TEXT PRIMARY KEY,
                items JSONB NOT NULL,
                source_url TEXT NOT NULL,
                fetched_at TIMESTAMPTZ NOT NULL
            )
        """)


def get_snapshot(kind: str):
    with connection() as conn:
        return conn.execute(
            "SELECT items, source_url, fetched_at FROM dataset_snapshots WHERE kind = %s",
            (kind,),
        ).fetchone()


def snapshot_kinds() -> set[str]:
    with connection() as conn:
        return {row["kind"] for row in conn.execute("SELECT kind FROM dataset_snapshots")}


def insert_snapshot_if_missing(kind, items, source_url, fetched_at) -> bool:
    """Seed only an absent dataset, even when multiple API workers start together."""
    with connection() as conn:
        result = conn.execute(
            """INSERT INTO dataset_snapshots (kind, items, source_url, fetched_at)
               VALUES (%s, %s, %s, %s) ON CONFLICT (kind) DO NOTHING""",
            (kind, Jsonb(items), source_url, fetched_at),
        )
        return result.rowcount == 1


def save_snapshot(kind, items, source_url, fetched_at):
    with connection() as conn:
        conn.execute(
            """INSERT INTO dataset_snapshots (kind, items, source_url, fetched_at)
               VALUES (%s, %s, %s, %s) ON CONFLICT (kind) DO UPDATE SET
               items=EXCLUDED.items, source_url=EXCLUDED.source_url,
               fetched_at=EXCLUDED.fetched_at""",
            (kind, Jsonb(items), source_url, fetched_at),
        )
