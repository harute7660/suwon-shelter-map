import gzip
import hashlib
import json
import math
from contextlib import contextmanager
from unittest.mock import Mock

import pytest
from fastapi.testclient import TestClient

from app import db, poi_catalog
from app.main import app

client = TestClient(app)
ORIGIN = {"longitude": 127.0358, "latitude": 37.3005}
META = {
    "source_url": "https://www.data.go.kr/data/15083033/fileData.do",
    "fetched_at": "2026-11-11T00:00:00Z", "data_date": "2026-09-30",
}


def item(identifier="test-only", **updates):
    return {
        "id": identifier, "name": "TEST ONLY", "category": "convenience",
        "address": "TEST ADDRESS", "location": ORIGIN,
        "position_note": None, "source_ids": [identifier], **updates,
    }


def write_bundle(directory, records=None, meta=None, **manifest_updates):
    payload = gzip.compress(json.dumps({
        "meta": meta or META, "items": records if records is not None else [item()],
    }).encode())
    manifest = {
        "schema_version": 1, "count": 1, "sha256": hashlib.sha256(payload).hexdigest(),
        **META, **manifest_updates,
    }
    (directory / "pois-manifest.json").write_text(json.dumps(manifest), encoding="utf-8")
    (directory / "pois.json.gz").write_bytes(payload)


def use_connection(monkeypatch, connection):
    @contextmanager
    def fake_connection():
        yield connection
    monkeypatch.setattr(db, "connection", fake_connection)


@pytest.mark.parametrize("query", [
    "longitude=nan&latitude=37", "longitude=inf&latitude=37",
    "longitude=123&latitude=37", "longitude=127&latitude=41",
    "longitude=127&latitude=37&radius_m=5001",
    "longitude=127&latitude=37&radius_m=0",
    "longitude=127&latitude=37&radius_m=2.5", "latitude=37",
])
def test_invalid_query_does_not_touch_database(monkeypatch, query):
    query_catalog = Mock()
    monkeypatch.setattr(poi_catalog, "nearby_pois", query_catalog)
    assert client.get("/api/pois?" + query).status_code == 422
    query_catalog.assert_not_called()


def test_radius_filter_is_exact_and_deterministic():
    def row(identifier, meters):
        value = item(identifier)
        value.pop("location")
        return {
            **value, "longitude": ORIGIN["longitude"],
            "latitude": ORIGIN["latitude"] + math.degrees(meters / poi_catalog.EARTH_RADIUS_M),
        }
    rows = [row("outside", 1000.01), row("b", 10), row("a", 10), row("inside", 999.99)]
    selected = poi_catalog.select_within_radius(rows, **ORIGIN, radius_m=1000)
    assert [entry.id for entry in selected] == ["a", "b", "inside"]


def test_query_returns_all_in_range_and_preserves_provenance(monkeypatch):
    row = item()
    row.pop("location")
    row.update(ORIGIN)
    connection = Mock()
    metadata_result, records_result = Mock(), Mock()
    metadata_result.fetchone.return_value = META
    records_result.fetchall.return_value = [row]
    connection.execute.side_effect = [metadata_result, records_result]
    use_connection(monkeypatch, connection)
    response = client.get("/api/pois", params={**ORIGIN, "radius_m": 500})
    assert response.status_code == 200
    data = response.json()
    assert data["total"] == 1
    assert data["items"][0]["source_ids"] == ["test-only"]
    assert data["meta"]["data_date"] == "2026-09-30"
    sql, bounds = connection.execute.call_args.args
    assert "LIMIT" not in sql
    assert bounds[0] < ORIGIN["longitude"] < bounds[1]
    assert bounds[2] < ORIGIN["latitude"] < bounds[3]


def test_missing_catalog_is_not_reported_as_empty_ready_data(monkeypatch):
    connection = Mock()
    connection.execute.return_value.fetchone.return_value = None
    use_connection(monkeypatch, connection)
    response = client.get("/api/pois", params=ORIGIN)
    assert response.status_code == 503
    assert "아직" in response.json()["detail"]
    assert connection.execute.call_count == 1


def test_existing_catalog_is_never_replaced(monkeypatch, tmp_path):
    connection = Mock()
    connection.execute.return_value.fetchone.return_value = {"singleton": True}
    use_connection(monkeypatch, connection)
    loader = Mock()
    monkeypatch.setattr(poi_catalog, "load_bundle", loader)
    assert poi_catalog.seed_missing_catalog(tmp_path) == 0
    loader.assert_not_called()
    connection.cursor.assert_not_called()


def test_orphan_rows_are_not_silently_deleted(monkeypatch, tmp_path):
    connection = Mock()
    lock, metadata, rows = Mock(), Mock(), Mock()
    metadata.fetchone.return_value = None
    rows.fetchone.return_value = {"id": "operator-data"}
    connection.execute.side_effect = [lock, metadata, rows]
    use_connection(monkeypatch, connection)
    with pytest.raises(ValueError, match="refusing to overwrite"):
        poi_catalog.seed_missing_catalog(tmp_path)
    connection.cursor.assert_not_called()


@pytest.mark.parametrize("corruption", [
    "checksum", "duplicate", "count", "coordinate", "nan", "category", "date", "source",
])
def test_corrupt_bundle_is_rejected(tmp_path, corruption):
    records, meta, manifest = [item()], dict(META), {}
    if corruption == "checksum":
        manifest["sha256"] = "bad"
    elif corruption == "duplicate":
        records *= 2
        manifest["count"] = 2
    elif corruption == "count":
        manifest["count"] = 2
    elif corruption == "coordinate":
        records[0]["location"] = {"longitude": 0, "latitude": 0}
    elif corruption == "nan":
        records[0]["location"] = {"longitude": float("nan"), "latitude": 37}
    elif corruption == "category":
        records[0]["category"] = "charging_station"
    elif corruption == "date":
        meta["fetched_at"] = manifest["fetched_at"] = "2026-11-11T00:00:00"
    elif corruption == "source":
        meta["source_url"] = "https://example.org/wrong-source"
    write_bundle(tmp_path, records=records, meta=meta, **manifest)
    with pytest.raises(ValueError):
        poi_catalog.load_bundle(tmp_path)


def test_good_bundle_keeps_collection_and_data_dates_distinct(tmp_path):
    write_bundle(tmp_path)
    records, meta = poi_catalog.load_bundle(tmp_path)
    assert len(records) == 1
    assert meta.fetched_at.month == 11
    assert meta.data_date.month == 9
