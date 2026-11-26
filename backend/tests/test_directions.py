from unittest.mock import Mock

import pytest
from fastapi.testclient import TestClient

from app import db, poi_catalog
from app.common import Point
from app.features import routes, tmap_routes
from app.main import app

client = TestClient(app)
ORIGIN = {"longitude": 127.0358, "latitude": 37.3005}
NEAR = {"id": "near", "name": "TEST NEAR", "address": "TEST ADDRESS",
        "location": ORIGIN}
FAR = {"id": "chosen", "name": "TEST CHOSEN", "address": "TEST ADDRESS",
       "location": {"longitude": 127.04, "latitude": 37.31}}


def setup(monkeypatch, items):
    snapshot = Mock(return_value={"items": items})
    provider = Mock(return_value=tmap_routes.TmapRouteResult(
        970, 780, [Point(**ORIGIN), Point(**FAR["location"])],
    ))
    monkeypatch.setattr(db, "get_snapshot", snapshot)
    monkeypatch.setattr(routes, "get_walking_route", provider)
    return snapshot, provider


def request(**kwargs):
    return client.post("/api/routes/directions", json={
        "origin": ORIGIN, "destination_type": "shelter", "destination_id": "chosen", **kwargs,
    })


def test_chosen_destination_not_replaced_by_nearest(monkeypatch):
    snapshot, provider = setup(monkeypatch, [NEAR, FAR])
    response = request()
    assert response.status_code == 200
    snapshot.assert_called_once_with("shelters")
    provider.assert_called_once_with(origin=Point(**ORIGIN), destination=Point(**FAR["location"]))
    assert response.json() == {
        "destination_id": "chosen", "destination_name": "TEST CHOSEN",
        "destination_category": "shelter", "distance_m": 970, "duration_s": 780,
        "path": [ORIGIN, FAR["location"]],
    }


@pytest.mark.parametrize("kind", ["water", "emergency_medical"])
def test_existing_facility_backend_contract_kept(monkeypatch, kind):
    snapshot, provider = setup(monkeypatch, [{**FAR, "kind": kind}])
    response = request(destination_type="facility")
    assert response.status_code == 200
    snapshot.assert_called_once_with("facilities")
    assert response.json()["destination_category"] == kind
    assert provider.call_count == 1


@pytest.mark.parametrize("changes", [
    {"destination_id": " "}, {"destination_type": "hospital"},
    {"origin": {"longitude": 200, "latitude": 37}},
    {"destination": {"longitude": 0, "latitude": 0}},
])
def test_invalid_or_client_supplied_destination_coordinates_rejected(monkeypatch, changes):
    _, provider = setup(monkeypatch, [FAR])
    assert request(**changes).status_code == 422
    provider.assert_not_called()


@pytest.mark.parametrize("snapshot_value,code", [(None, 503), ({"items": [NEAR]}, 404)])
def test_missing_dataset_or_id_does_not_call_tmap(monkeypatch, snapshot_value, code):
    snapshot, provider = setup(monkeypatch, [])
    snapshot.return_value = snapshot_value
    assert request().status_code == code
    provider.assert_not_called()


def test_missing_key_and_upstream_failure(monkeypatch):
    _, provider = setup(monkeypatch, [FAR])
    provider.side_effect = tmap_routes.TmapRouteError("private failure")
    response = request()
    assert response.status_code == 502
    assert "private failure" not in response.text
    monkeypatch.setattr(routes, "get_walking_route", tmap_routes.get_walking_route)
    monkeypatch.delenv("TMAP_API_KEY", raising=False)
    network = Mock()
    monkeypatch.setattr(tmap_routes, "urlopen", network)
    assert request().status_code == 503
    network.assert_not_called()


def poi(category: str):
    return poi_catalog.PublicPoi(
        id="poi-1", name="TEST CLINIC", category=category, address="TEST ADDRESS",
        location=Point(**FAR["location"]), source_ids=["TEST"],
    )


@pytest.mark.parametrize("category", ["hospital", "pharmacy"])
def test_medical_poi_destination_routed_from_catalog(monkeypatch, category):
    snapshot, provider = setup(monkeypatch, [])
    lookup = Mock(return_value=poi(category))
    monkeypatch.setattr(poi_catalog, "find_poi", lookup)
    response = request(destination_type="poi", destination_id="poi-1")
    assert response.status_code == 200
    lookup.assert_called_once_with("poi-1")
    snapshot.assert_not_called()
    provider.assert_called_once_with(origin=Point(**ORIGIN), destination=Point(**FAR["location"]))
    assert response.json()["destination_category"] == category
    assert response.json()["destination_name"] == "TEST CLINIC"


@pytest.mark.parametrize("found", [None, poi("convenience")])
def test_missing_or_non_medical_poi_not_routed(monkeypatch, found):
    _, provider = setup(monkeypatch, [])
    monkeypatch.setattr(poi_catalog, "find_poi", Mock(return_value=found))
    assert request(destination_type="poi", destination_id="poi-1").status_code == 404
    provider.assert_not_called()
