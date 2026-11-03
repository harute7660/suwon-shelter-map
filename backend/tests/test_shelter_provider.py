"""Synthetic provider responses only; never written to the running app's database."""
from urllib.error import HTTPError
from urllib.parse import parse_qs, urlparse

import pytest

import sync_shelters
from app.providers import mois_shelters as provider


def row(number="test-1", **updates):
    return {
        "OPN_ATMY_GRP_CD": "3740000", "MNG_NO": number, "OPER_STTS": "사용중",
        "RMV_YMD": "", "FCLT_NM": "TEST ONLY <b>대피소</b>",
        "ROAD_NM_WHOL_ADDR": "경기도 수원시 테스트 주소", "LCTN_WHOL_ADDR": "TEST 지번",
        "LAT_EPSG4326": "37.3", "LOT_EPST4326": "127.03", "MAX_ACTC_PERNE": "1,000",
        **updates,
    }


def page(items, total, code="00"):
    return {"response": {"header": {"resultCode": code}, "body": {
        "totalCount": total, "items": {"item": items},
    }}}


def test_pagination_keeps_nationwide_rows_and_uses_lon_lat_without_conversion():
    pages = [page([row()], 2), page([row(
        "test-jeju", OPN_ATMY_GRP_CD="6510000", ROAD_NM_WHOL_ADDR="제주특별자치도 테스트",
        LAT_EPSG4326="33.5", LOT_EPST4326="126.5",
    )], 2)]
    calls = []

    def fetch(key, index):
        calls.append(index)
        return pages[index - 1]

    result = provider.collect_shelters("TEST-KEY", fetch=fetch)
    assert calls == [1, 2]
    assert result.received == len(result.items) == 2
    assert result.items[0].location.longitude == 127.03
    assert result.items[1].location.latitude == 33.5
    assert result.items[0].registered_capacity == 1000
    assert result.fetched_at.tzinfo is not None


@pytest.mark.parametrize("updates,reason", [
    ({"RMV_YMD": "20260101"}, "inactive_or_unknown_status"),
    ({"OPER_STTS": "해제"}, "inactive_or_unknown_status"),
    ({"OPER_STTS": ""}, "inactive_or_unknown_status"),
    ({"LAT_EPSG4326": ""}, "invalid_coordinates"),
    ({"LAT_EPSG4326": "NaN"}, "invalid_coordinates"),
    ({"LAT_EPSG4326": "127", "LOT_EPST4326": "37"}, "invalid_coordinates"),
    ({"LAT_EPSG4326": "200000"}, "invalid_coordinates"),
    ({"ROAD_NM_WHOL_ADDR": "", "LCTN_WHOL_ADDR": None}, "missing_address"),
    ({"MNG_NO": ""}, "missing_identity"),
])
def test_unusable_or_revoked_rows_are_not_plotted(updates, reason):
    assert provider.normalize(row(**updates)) == (None, reason)


def test_road_address_falls_back_to_lot_address_without_inventing_capacity():
    shelter, reason = provider.normalize(row(ROAD_NM_WHOL_ADDR=None, MAX_ACTC_PERNE="미상"))
    assert reason is None
    assert shelter.address == "TEST 지번"
    assert shelter.registered_capacity is None


@pytest.mark.parametrize("pages", [
    [page([row()], 2), page([], 2)],
    [page([row()], 2), page([row("other")], 3)],
    [page([row(), row()], 2)],
    [page([row()], 0)],
    [page([], 0)],
    [page([row(OPER_STTS="해제")], 1)],
    [{"response": {"header": {"resultCode": "30", "resultMsg": "secret"}}}],
    [{"unexpected": "format"}],
])
def test_partial_duplicate_empty_or_error_responses_fail_without_success(pages):
    with pytest.raises(provider.ProviderError):
        provider.collect_shelters("TEST-KEY", fetch=lambda key, index: pages[index - 1])


def test_missing_key_makes_no_network_request():
    with pytest.raises(provider.ProviderError, match="DATA_GO_KR_SERVICE_KEY"):
        provider.collect_shelters("", fetch=lambda *_: pytest.fail("must not call"))


def test_decoded_key_is_encoded_once_and_transport_error_does_not_expose_it(monkeypatch):
    def fail(request, timeout):
        query = parse_qs(urlparse(request.full_url).query)
        assert query["serviceKey"] == ["TEST+/="]
        assert query["numOfRows"] == ["100"]
        assert not any(x.startswith("cond[") for x in query)
        raise HTTPError(request.full_url, 403, "TEST+/=", {}, None)

    monkeypatch.setattr(provider, "urlopen", fail)
    with pytest.raises(provider.ProviderError) as exc:
        provider.fetch_page("TEST+/=", 1)
    assert "TEST" not in str(exc.value)
    assert "https://" not in str(exc.value)


def test_sync_does_not_touch_saved_snapshot_after_provider_failure(monkeypatch):
    def fail(key):
        raise provider.ProviderError("일부 페이지 실패")

    monkeypatch.setattr(sync_shelters, "collect_shelters", fail)
    monkeypatch.setattr(sync_shelters.db, "initialize", lambda: pytest.fail("must not touch DB"))
    monkeypatch.setattr(sync_shelters.db, "save_snapshot", lambda *_: pytest.fail("must not save"))
    with pytest.raises(provider.ProviderError):
        sync_shelters.synchronize("TEST-KEY")


def test_sync_saves_only_validated_complete_result_and_public_source(monkeypatch):
    result = provider.collect_shelters("TEST-KEY", fetch=lambda *_: page([row()], 1))
    saved = []
    monkeypatch.setattr(sync_shelters, "collect_shelters", lambda _: result)
    monkeypatch.setattr(sync_shelters.db, "initialize", lambda: None)
    monkeypatch.setattr(sync_shelters.db, "save_snapshot", lambda *args: saved.append(args))
    sync_shelters.synchronize("TEST-KEY")
    assert saved[0][0] == "shelters"
    assert len(saved[0][1]) == 1
    assert saved[0][2] == provider.SOURCE_URL
