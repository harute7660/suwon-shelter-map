import json
from io import BytesIO
from unittest.mock import Mock
from urllib.error import HTTPError, URLError

import pytest

from app.common import Point
from app.features import tmap_routes

ORIGIN = Point(longitude=127, latitude=37)
DESTINATION = Point(longitude=127.002, latitude=37.002)


def test_provider_sends_coordinates_and_parses_route(monkeypatch):
    monkeypatch.setenv("TMAP_API_KEY", "test-only-key")
    payload = {"features": [
        {"properties": {"totalDistance": 450, "totalTime": 360},
         "geometry": {"type": "Point", "coordinates": [127, 37]}},
        {"geometry": {"type": "LineString", "coordinates": [[127, 37], [127.001, 37.001]]}},
        {"geometry": {"type": "MultiLineString", "coordinates": [
            [[127.001, 37.001], [127.002, 37.002]],
        ]}},
    ]}
    fetch = Mock(return_value=BytesIO(json.dumps(payload).encode()))
    monkeypatch.setattr(tmap_routes, "urlopen", fetch)
    result = tmap_routes.get_walking_route(ORIGIN, DESTINATION)
    assert result.distance_m == 450
    assert result.duration_s == 360
    assert result.path == [ORIGIN, Point(longitude=127.001, latitude=37.001), DESTINATION]
    request = fetch.call_args.args[0]
    sent = json.loads(request.data)
    assert request.get_method() == "POST"
    assert float(sent["startX"]) == ORIGIN.longitude
    assert float(sent["startY"]) == ORIGIN.latitude
    assert float(sent["endX"]) == DESTINATION.longitude
    assert float(sent["endY"]) == DESTINATION.latitude
    assert sent["resCoordType"] == "WGS84GEO"
    assert request.get_header("Appkey") == "test-only-key"


def test_missing_key_makes_no_external_request(monkeypatch):
    monkeypatch.delenv("TMAP_API_KEY", raising=False)
    fetch = Mock()
    monkeypatch.setattr(tmap_routes, "urlopen", fetch)
    with pytest.raises(tmap_routes.TmapRouteError):
        tmap_routes.get_walking_route(ORIGIN, DESTINATION)
    fetch.assert_not_called()


@pytest.mark.parametrize("error", [
    TimeoutError(), URLError("offline"),
    HTTPError("https://example.org/test-only", 429, "quota", {}, None),
])
def test_upstream_errors_are_normalized(monkeypatch, error):
    monkeypatch.setenv("TMAP_API_KEY", "test-only-key")
    monkeypatch.setattr(tmap_routes, "urlopen", Mock(side_effect=error))
    with pytest.raises(tmap_routes.TmapRouteError):
        tmap_routes.get_walking_route(ORIGIN, DESTINATION)


@pytest.mark.parametrize("payload", [b"not-json", b'{"features": []}', b'{}'])
def test_invalid_responses_never_produce_routes(monkeypatch, payload):
    monkeypatch.setenv("TMAP_API_KEY", "test-only-key")
    monkeypatch.setattr(tmap_routes, "urlopen", Mock(return_value=BytesIO(payload)))
    with pytest.raises(tmap_routes.TmapRouteError):
        tmap_routes.get_walking_route(ORIGIN, DESTINATION)


@pytest.mark.parametrize("distance,duration", [(-1, 10), (10, -1), ("nan", 10), (10, "inf")])
def test_invalid_metrics_are_reported_as_provider_failure(monkeypatch, distance, duration):
    monkeypatch.setenv("TMAP_API_KEY", "test-only-key")
    payload = {"features": [{
        "properties": {"totalDistance": distance, "totalTime": duration},
        "geometry": {"type": "LineString", "coordinates": [[127, 37], [127.002, 37.002]]},
    }]}
    fetch = Mock(return_value=BytesIO(json.dumps(payload).encode()))
    monkeypatch.setattr(tmap_routes, "urlopen", fetch)
    with pytest.raises(tmap_routes.TmapRouteError):
        tmap_routes.get_walking_route(ORIGIN, DESTINATION)
