from fastapi.testclient import TestClient

from app import db
from app.main import app
from import_dataset import validate_items

client = TestClient(app)


def test_unloaded_data_is_distinct_from_an_empty_real_dataset(monkeypatch):
    monkeypatch.setattr(db, "get_snapshot", lambda kind: None)
    for endpoint in ("shelters", "incidents", "facilities"):
        response = client.get(f"/api/{endpoint}")
        assert response.status_code == 200
        assert response.json()["meta"]["status"] == "not_loaded"
        assert response.json()["items"] == []
    monkeypatch.setattr(db, "get_snapshot", lambda kind: {
        "items": [], "source_url": "https://example.org/test-fixture",
        "fetched_at": "2026-01-01T00:00:00Z",
    })
    assert client.get("/api/shelters").json()["meta"]["status"] == "ready"


def test_route_comparison_requires_shelter_snapshot(monkeypatch):
    monkeypatch.setattr(db, "get_snapshot", lambda kind: None)
    response = client.post("/api/routes/compare", json={
        "origin": {"longitude": 127.0, "latitude": 37.3}, "shelter_ids": ["test-only"],
    })
    assert response.status_code == 503


def test_invalid_location_and_too_many_candidates_are_rejected():
    for origin, ids in [
        ({"longitude": 200, "latitude": 37}, ["a"]),
        ({"longitude": 127, "latitude": 37}, ["a", "b", "c", "d"]),
        ({"longitude": 127, "latitude": 37}, ["a", "a"]),
    ]:
        assert client.post("/api/routes/compare", json={
            "origin": origin, "shelter_ids": ids,
        }).status_code == 422


def test_import_rejects_duplicate_identifiers():
    import pytest
    item = {"id": "test", "name": "TEST ONLY", "address": "TEST ONLY",
            "location": {"longitude": 127, "latitude": 37}}
    with pytest.raises(ValueError, match="중복"):
        validate_items("shelters", [item, item])


def test_water_facility_defaults_and_metadata(monkeypatch):
    item = {"id": "water-test", "name": "TEST ONLY", "kind": "water",
            "location": {"longitude": 127, "latitude": 37}}
    normalized = validate_items("facilities", [item])[0]
    assert normalized["water_usage"] == "unknown"
    assert normalized["water_quality_checked_at"] is None
    item.update(
        address="TEST ADDRESS", water_usage="domestic", water_quality_checked_at="2026-01-01"
    )
    stored = validate_items("facilities", [item])
    monkeypatch.setattr(db, "get_snapshot", lambda kind: {
        "items": stored, "source_url": "https://example.org/test-only",
        "fetched_at": "2026-01-01T00:00:00Z",
    })
    response = client.get("/api/facilities").json()
    assert response["items"][0]["address"] == "TEST ADDRESS"
    assert response["items"][0]["water_usage"] == "domestic"
    import pytest
    with pytest.raises(ValueError):
        validate_items("facilities", [{**item, "water_usage": "safe"}])
