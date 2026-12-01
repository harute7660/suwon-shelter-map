import pytest

from app.providers import mois_water as provider


def row(number="TEST-1", **updates):
    return {
        "FCLT_MNG_NO": number, "HALAREA_NM": "TEST 급수시설",
        "CTPV_NM": "TEST시", "SGG_NM": "TEST구", "EMD_NM": "TEST동",
        "ROAD_NM": "TEST대로", "ADDR_MNO": "828", "ADDR_SNO": "0",
        "RPRS_ADDR_YN": "Y",
        # Web Mercator point near Incheon (lat 37.456, lon 126.709).
        "XMAP_CRTS": "1.4105161807571717E7", "YMAP_CRTS": "4502897.182084864",
        **updates,
    }


def page(items, total, code="00", index=1):
    return {
        "header": {"resultCode": code, "resultMsg": "TEST"},
        "numOfRows": len(items), "pageNo": index, "totalCount": total, "body": items,
    }


def collect(pages):
    calls = []

    def fetch(key, index):
        calls.append(index)
        return pages[index - 1]

    return provider.collect_water_facilities("TEST-KEY", fetch=fetch), calls


def test_pagination_reads_every_page():
    result, calls = collect([page([row("A")], 2), page([row("B")], 2, index=2)])
    assert calls == [1, 2]
    assert result.received == len(result.items) == 2


def test_repeated_page_cannot_replace_the_snapshot():
    with pytest.raises(provider.ProviderError, match="페이지"):
        collect([page([row("A")], 2), page([row("A")], 2)])


def test_converts_web_mercator_to_lat_lon():
    result, _ = collect([page([row()], 1)])
    location = result.items[0].location
    assert location.latitude == pytest.approx(37.45627, abs=1e-4)
    assert location.longitude == pytest.approx(126.70882, abs=1e-4)


def test_maps_fields_without_inventing_values():
    result, _ = collect([page([row()], 1)])
    item = result.items[0]
    assert item.id == "mois-water:TEST-1"
    assert item.kind == "water"
    assert item.water_usage == "unknown"
    assert item.phone is None
    assert item.water_quality_checked_at is None
    assert item.operating_status is None


@pytest.mark.parametrize(("sub", "expected"), [
    ("0", "TEST시 TEST구 TEST대로 828"),
    ("12", "TEST시 TEST구 TEST대로 828-12"),
])
def test_builds_road_address(sub, expected):
    result, _ = collect([page([row(ADDR_SNO=sub)], 1)])
    assert result.items[0].address == expected


def test_falls_back_to_area_without_road_address():
    result, _ = collect([page([row(ROAD_NM="")], 1)])
    assert result.items[0].address == "TEST시 TEST구 TEST동"


def test_excludes_invalid_and_non_representative_rows():
    rows = [
        row("A"), row("B", XMAP_CRTS=""), row("C", YMAP_CRTS="0"),
        row("D", RPRS_ADDR_YN="N"), row("E", HALAREA_NM=""),
    ]
    result, _ = collect([page(rows, 5)])
    assert [x.id for x in result.items] == ["mois-water:A"]
    assert result.excluded == {
        "invalid_coordinates": 2, "non_representative_address": 1, "missing_identity": 1,
    }


def test_counts_duplicate_ids_once():
    result, _ = collect([page([row("A"), row("A")], 2)])
    assert len(result.items) == 1
    assert result.excluded == {"duplicate": 1}


def test_rejects_error_result_code():
    with pytest.raises(provider.ProviderError):
        collect([page([row()], 1, code="99")])


def test_rejects_missing_key():
    with pytest.raises(provider.ProviderError):
        provider.collect_water_facilities("", fetch=lambda key, index: page([row()], 1))


def test_rejects_when_nothing_valid():
    with pytest.raises(provider.ProviderError):
        collect([page([row(XMAP_CRTS="abc")], 1)])


def test_rejects_count_change_during_collection():
    with pytest.raises(provider.ProviderError):
        collect([page([row("A")], 2), page([row("B")], 3, index=2)])