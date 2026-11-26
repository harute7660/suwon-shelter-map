from unittest.mock import Mock

import pytest
from fastapi.testclient import TestClient

from app import db
from app.common import Point
from app.features import routes
from app.features.tmap_routes import TmapRouteError, TmapRouteResult
from app.main import app

client = TestClient(app)
ORIGIN = {"longitude": 127.0, "latitude": 37.0}


def shelter(identifier, longitude, latitude=37.0):
    return {
        "id": identifier, "name": "TEST ONLY", "address": "TEST ONLY",
        "location": {"longitude": longitude, "latitude": latitude},
    }


def install_snapshot(monkeypatch, items):
    get_snapshot = Mock(return_value={"items": items})
    monkeypatch.setattr(db, "get_snapshot", get_snapshot)
    return get_snapshot


def install_provider(monkeypatch):
    provider = Mock(side_effect=lambda origin, destination: TmapRouteResult(
        distance_m=875, duration_s=690, path=[origin, destination],
    ))
    monkeypatch.setattr(routes, "get_walking_route", provider)
    return provider


def test_server_selects_three_nearest_and_returns_provider_values(monkeypatch):
    # Deliberately unordered; a more distant shelter must not spend API quota.
    items = [shelter("far", 128), shelter("third", 127.003),
             shelter("first", 127.001), shelter("second", 127.002)]
    snapshot = install_snapshot(monkeypatch, items)
    provider = install_provider(monkeypatch)

    response = client.post("/api/routes/compare", json={"origin": ORIGIN})

    assert response.status_code == 200
    assert [r["shelter_id"] for r in response.json()] == ["first", "second", "third"]
    snapshot.assert_called_once_with("shelters")
    assert provider.call_count == 3
    for result, call in zip(response.json(), provider.call_args_list):
        assert call.kwargs["origin"] == Point(**ORIGIN)
        assert result["path"][-1] == call.kwargs["destination"].model_dump()
        assert result["distance_m"] == 875
        assert result["duration_s"] == 690


def test_new_origin_changes_candidates(monkeypatch):
    install_snapshot(monkeypatch, [shelter(str(i), 127 + i / 100) for i in range(5)])
    install_provider(monkeypatch)
    response = client.post("/api/routes/compare", json={
        "origin": {"longitude": 127.05, "latitude": 37},
    })
    assert [r["shelter_id"] for r in response.json()] == ["4", "3", "2"]


def test_equal_distance_uses_id_for_stable_selection(monkeypatch):
    install_snapshot(monkeypatch, [shelter(i, 127.001) for i in ["d", "c", "b", "a"]])
    install_provider(monkeypatch)
    response = client.post("/api/routes/compare", json={"origin": ORIGIN})
    assert [r["shelter_id"] for r in response.json()] == ["a", "b", "c"]


@pytest.mark.parametrize("count", [0, 1, 2])
def test_fewer_than_three_shelters_returns_only_available(monkeypatch, count):
    install_snapshot(monkeypatch, [shelter(str(i), 127.001 + i / 100) for i in range(count)])
    provider = install_provider(monkeypatch)
    response = client.post("/api/routes/compare", json={"origin": ORIGIN})
    assert response.status_code == 200
    assert len(response.json()) == provider.call_count == count


def test_client_cannot_override_server_candidates(monkeypatch):
    provider = install_provider(monkeypatch)
    response = client.post("/api/routes/compare", json={
        "origin": ORIGIN, "shelter_ids": ["client-picked"],
    })
    assert response.status_code == 422
    provider.assert_not_called()


def test_provider_failure_does_not_return_invented_or_partial_routes(monkeypatch):
    install_snapshot(monkeypatch, [shelter("a", 127.001), shelter("b", 127.002)])
    provider = install_provider(monkeypatch)
    provider.side_effect = [
        TmapRouteResult(100, 80, [Point(**ORIGIN), Point(longitude=127.001, latitude=37)]),
        TmapRouteError("private upstream diagnostic"),
    ]
    response = client.post("/api/routes/compare", json={"origin": ORIGIN})
    assert response.status_code == 502
    assert "private upstream diagnostic" not in response.text


def test_candidate_distance_is_geographic_not_degrees():
    origin = Point(longitude=127, latitude=37)
    assert routes.straight_distance_m(origin, origin) == 0
    assert routes.straight_distance_m(origin, Point(longitude=127, latitude=38)) == pytest.approx(
        111195, abs=1,
    )
    assert routes.straight_distance_m(origin, Point(longitude=128, latitude=37)) < 90000


def test_unconfigured_tmap_is_reported_as_unavailable_without_network(monkeypatch):
    from app.features import tmap_routes
    install_snapshot(monkeypatch, [shelter("a", 127.001)])
    monkeypatch.delenv("TMAP_API_KEY", raising=False)
    fetch = Mock()
    monkeypatch.setattr(tmap_routes, "urlopen", fetch)
    response = client.post("/api/routes/compare", json={"origin": ORIGIN})
    assert response.status_code == 503
    assert "준비되지 않았습니다" in response.json()["detail"]
    fetch.assert_not_called()
