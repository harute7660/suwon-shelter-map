import io
import json
from urllib.error import URLError

import pytest
from fastapi.testclient import TestClient

from app.features import places
from app.main import app

client = TestClient(app)
QUERY = {"query": "테스트 건물", "west": 124, "south": 32.5, "east": 132.3, "north": 39}


@pytest.fixture(autouse=True)
def reset_provider(monkeypatch):
    monkeypatch.setenv("PLACE_SEARCH_URL", "https://example.org/api/")
    monkeypatch.setattr(places, "_next_request", 0)
    places._cache.clear()


def feature(lon=127, country="KR"):
    return {"geometry": {"type": "Point", "coordinates": [lon, 37.5]},
            "properties": {"name": "TEST ONLY 건물", "osm_type": "W", "osm_id": 1,
                           "countrycode": country, "city": "서울특별시", "street": "테스트로"}}


def test_place_search_filters_invalid_and_foreign_results_and_caches(monkeypatch):
    calls = []

    def fetch(request, timeout):
        calls.append(request)
        return io.BytesIO(json.dumps({"features": [feature(), feature(), feature(150),
                                                   feature(127, "JP"), {}]}).encode())

    monkeypatch.setattr(places, "urlopen", fetch)
    first = client.post("/api/places/search", json=QUERY)
    assert first.status_code == 200
    assert len(first.json()["items"]) == 1
    assert first.json()["items"][0]["location"] == {"longitude": 127, "latitude": 37.5}
    assert client.post("/api/places/search", json=QUERY).json() == first.json()
    assert len(calls) == 1
    assert "ShelterMapCourseProject" in calls[0].get_header("User-agent")


def test_uncached_queries_are_rate_limited(monkeypatch):
    monkeypatch.setattr(places, "_next_request", float("inf"))
    assert client.post("/api/places/search", json=QUERY).status_code == 429


def test_provider_failure_is_distinct_from_empty_results(monkeypatch):
    def fail(*args, **kwargs):
        raise URLError("test-only offline")

    monkeypatch.setattr(places, "urlopen", fail)
    response = client.post("/api/places/search", json=QUERY)
    assert response.status_code == 503
    assert "지도" in response.json()["detail"]


def test_invalid_or_disabled_search(monkeypatch):
    for patch in ({"query": " "}, {"west": 133}, {"west": 128, "east": 127}):
        assert client.post("/api/places/search", json={**QUERY, **patch}).status_code == 422
    monkeypatch.setenv("PLACE_SEARCH_URL", "")
    assert client.post("/api/places/search", json=QUERY).status_code == 503
