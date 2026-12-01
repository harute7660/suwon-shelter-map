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
    connection.execute.return_value.fetchall.return_value = []
    use_connection(monkeypatch, connection)
    response = client.get("/api/pois", params=ORIGIN)
    assert response.status_code == 503
    assert "아직" in response.json()["detail"]
    assert connection.execute.call_count == 1


def test_existing_catalog_is_never_replaced(monkeypatch, tmp_path):
    connection = Mock()
    lock, metadata, marker = Mock(), Mock(), Mock()
    metadata.fetchone.return_value = META
    marker.fetchall.return_value = [{"category": "pharmacy"}, {"category": "hospital"}]
    connection.execute.side_effect = [lock, metadata, marker]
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


@pytest.mark.parametrize("category", ["pharmacy", "hospital"])
def test_medical_facilities_are_valid_bundle_items_and_results(monkeypatch, tmp_path, category):
    medical = item(f"{category}-only", category=category)
    write_bundle(tmp_path, records=[medical])
    records, meta = poi_catalog.load_bundle(tmp_path)
    monkeypatch.setattr(poi_catalog, "nearby_pois", lambda *args: poi_catalog.NearbyPois(
        meta=meta, items=records, total=1,
    ))
    response = client.get("/api/pois", params=ORIGIN)
    assert response.status_code == 200
    assert response.json()["items"][0]["category"] == category


def test_optional_hospital_subcategory_survives_bundle_copy_and_response(monkeypatch, tmp_path):
    records = [
        item("hospital-only", category="hospital", subcategory="내과/소아과 의원"),
        item("legacy-store"),
    ]
    write_bundle(tmp_path, records=records, count=2)
    items, metadata = poi_catalog.load_bundle(tmp_path)
    assert items[0].subcategory == "내과/소아과 의원"
    assert items[1].subcategory is None
    writer = Mock()

    @contextmanager
    def copying(_statement):
        yield writer

    @contextmanager
    def cursor():
        yield Mock(copy=copying)

    poi_catalog.copy_items(Mock(cursor=cursor), "COPY TEST ONLY", items)
    assert writer.write_row.call_args_list[0].args[0][-1] == "내과/소아과 의원"
    assert writer.write_row.call_args_list[1].args[0][-1] is None
    rows = [{**record, **record["location"]} for record in records]
    nearby = poi_catalog.select_within_radius(rows, **ORIGIN, radius_m=500)
    monkeypatch.setattr(poi_catalog, "nearby_pois", lambda *args: poi_catalog.NearbyPois(
        meta=metadata, items=nearby, total=len(nearby),
    ))
    response = client.get("/api/pois", params=ORIGIN)
    by_id = {value["id"]: value for value in response.json()["items"]}
    assert by_id["hospital-only"]["subcategory"] == "내과/소아과 의원"
    assert by_id["legacy-store"]["subcategory"] is None


def test_new_catalog_copies_all_categories_and_marks_actual_categories(monkeypatch, tmp_path):
    categories = {"convenience", "supermarket", "fuel", "pharmacy", "hospital"}
    records = [item(category, category=category) for category in sorted(categories)]
    write_bundle(tmp_path, records=records, count=len(records))
    connection = Mock()
    connection.execute.return_value.fetchone.return_value = None
    connection.execute.return_value.fetchall.return_value = []
    use_connection(monkeypatch, connection)
    copier, marker = Mock(), Mock()
    monkeypatch.setattr(poi_catalog, "copy_items", copier)
    monkeypatch.setattr(poi_catalog, "mark_seeded_categories", marker)
    assert poi_catalog.seed_missing_catalog(tmp_path) == 5
    assert {row.category for row in copier.call_args.args[2]} == categories
    assert marker.call_args.args[1] == categories
    assert "UPDATE" not in connection.execute.call_args.args[0]


@pytest.mark.parametrize("completed,expected", [
    (set(), {"pharmacy", "hospital"}),  # PR16, no category marker table existed.
    ({"pharmacy"}, {"hospital"}),  # PR17 upgrade retains every existing pharmacy.
    ({"hospital"}, {"pharmacy"}),  # A completed category is independently protected.
])
def test_old_catalog_adds_only_missing_categories_and_keeps_existing_identifiers(
    monkeypatch, tmp_path, completed, expected,
):
    categories = {"convenience", "supermarket", "fuel", "pharmacy", "hospital"}
    records = [item(category, category=category) for category in sorted(categories)]
    write_bundle(tmp_path, records=records, count=len(records))
    connection = Mock()
    connection.execute.return_value.fetchone.return_value = None
    connection.execute.return_value.fetchall.return_value = [
        {"category": category} for category in completed
    ]
    # Simulate existing rows with these same IDs: no insert, no overwrite.
    connection.execute.return_value.rowcount = 0
    copier = Mock()
    monkeypatch.setattr(poi_catalog, "copy_items", copier)
    assert poi_catalog.append_missing_categories(connection, META, tmp_path) == 0
    assert {row.category for row in copier.call_args.args[2]} == expected
    statements = [call.args[0] for call in connection.execute.call_args_list]
    insert = next(sql for sql in statements if "INSERT INTO public_pois\n" in sql)
    assert "ON CONFLICT (id) DO NOTHING" in insert
    assert any("INSERT INTO public_poi_seeded_categories" in sql for sql in statements)
    update = next(sql for sql in statements if "UPDATE public_poi_metadata" in sql)
    assert "(SELECT COUNT(*) FROM public_pois)" in update
    assert "source_url" not in update and "fetched_at" not in update and "data_date" not in update
    marked = {
        call.args[1][0] for call in connection.execute.call_args_list
        if "INSERT INTO public_poi_seeded_categories" in call.args[0]
    }
    assert marked == expected


@pytest.mark.parametrize("field,value", [
    ("source_url", "https://example.org/operator-catalog"),
    ("data_date", "2025-12-31"),
    ("fetched_at", "2026-11-01T00:00:00Z"),
])
def test_different_provenance_is_preserved_without_mixing_data(
    monkeypatch, tmp_path, field, value, caplog,
):
    write_bundle(tmp_path, records=[item("pharmacy-only", category="pharmacy")])
    connection = Mock()
    connection.execute.return_value.fetchone.return_value = None
    connection.execute.return_value.fetchall.return_value = []
    copier = Mock()
    monkeypatch.setattr(poi_catalog, "copy_items", copier)
    assert poi_catalog.append_missing_categories(connection, {**META, field: value}, tmp_path) == 0
    copier.assert_not_called()
    assert connection.execute.call_count == 1  # Only the completed-category lookup.
    assert "preserved" in caplog.text


def test_partial_copy_failure_does_not_mark_category_or_commit_metadata(monkeypatch, tmp_path):
    write_bundle(tmp_path, records=[item("pharmacy-only", category="pharmacy")])
    connection = Mock()
    connection.execute.return_value.fetchone.return_value = None
    connection.execute.return_value.fetchall.return_value = []
    outcome = []

    @contextmanager
    def transaction():
        try:
            yield connection
        except RuntimeError:
            outcome.append("rollback")
            raise
        else:
            outcome.append("commit")

    monkeypatch.setattr(db, "connection", transaction)
    lock, metadata, marker, staging = Mock(), Mock(), Mock(), Mock()
    metadata.fetchone.return_value = META
    marker.fetchall.return_value = []
    connection.execute.side_effect = [lock, metadata, marker, staging]
    monkeypatch.setattr(poi_catalog, "copy_items", Mock(side_effect=RuntimeError("copy failed")))
    with pytest.raises(RuntimeError, match="copy failed"):
        poi_catalog.seed_missing_catalog(tmp_path)
    assert outcome == ["rollback"]
    statements = [call.args[0] for call in connection.execute.call_args_list]
    assert not any("INSERT INTO public_poi_seeded_categories" in sql for sql in statements)
    assert not any("UPDATE public_poi_metadata" in sql for sql in statements)
    # A retry sees no marker and can complete; the failed attempt did not set a process flag.
    connection.execute.side_effect = None
    connection.execute.return_value.fetchone.return_value = None
    connection.execute.return_value.fetchall.return_value = []
    connection.execute.return_value.rowcount = 1
    copier = Mock()
    monkeypatch.setattr(poi_catalog, "copy_items", copier)
    assert poi_catalog.append_missing_categories(connection, META, tmp_path) == 1
    assert copier.call_count == 1


def test_find_poi_reads_one_row_by_id(monkeypatch):
    row = item("clinic-1", category="hospital")
    row.pop("location")
    row.update(ORIGIN)
    connection = Mock()
    metadata_result, row_result = Mock(), Mock()
    metadata_result.fetchone.return_value = {"?column?": 1}
    row_result.fetchone.return_value = row
    connection.execute.side_effect = [metadata_result, row_result]
    use_connection(monkeypatch, connection)
    found = poi_catalog.find_poi("clinic-1")
    assert found.id == "clinic-1" and found.category == "hospital"
    assert found.location.longitude == ORIGIN["longitude"]
    sql, params = connection.execute.call_args.args
    assert "WHERE id = %s" in sql and params == ("clinic-1",)


def test_find_poi_distinguishes_unknown_id_from_unloaded_catalog(monkeypatch):
    connection = Mock()
    loaded, missing = Mock(), Mock()
    loaded.fetchone.return_value = {"?column?": 1}
    missing.fetchone.return_value = None
    connection.execute.side_effect = [loaded, missing]
    use_connection(monkeypatch, connection)
    assert poi_catalog.find_poi("nope") is None
    connection = Mock()
    connection.execute.return_value.fetchone.return_value = None
    use_connection(monkeypatch, connection)
    with pytest.raises(Exception) as error:
        poi_catalog.find_poi("nope")
    assert getattr(error.value, "status_code", None) == 503
