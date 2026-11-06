import pytest

from app.providers import suwon_water as provider


def row(name="TEST 급수시설", **updates):
    return {
        "비상급수시설명": name,
        "도로명주소": "TEST 경기도 수원시 장안구 서부로 2066",
        "지번주소": "TEST 경기도 수원시 장안구 천천동 300번지",
        "위도": "37.29503539", "경도": "126.9748767",
        "문의연락처": "031-0000-0000", "용도": "음용수",
        **updates,
    }


def page(items, total):
    return {"page": 1, "perPage": len(items), "totalCount": total, "data": items}


def collect(pages):
    calls = []

    def fetch(key, index):
        calls.append(index)
        return pages[index - 1]

    return provider.collect_water_facilities("TEST-KEY", fetch=fetch), calls


def test_pagination_reads_every_page():
    result, calls = collect([page([row("A")], 2), page([row("B")], 2)])
    assert calls == [1, 2]
    assert result.received == len(result.items) == 2


def test_maps_fields_without_inventing_values():
    result, _ = collect([page([row()], 1)])
    item = result.items[0]
    assert item.kind == "water"
    assert item.location.latitude == pytest.approx(37.29503539)
    assert item.location.longitude == pytest.approx(126.9748767)
    assert item.address.startswith("TEST 경기도 수원시 장안구 서부로")
    assert item.phone == "031-0000-0000"
    assert item.water_quality_checked_at is None
    assert item.operating_status is None


@pytest.mark.parametrize(("raw", "expected"), [
    ("음용수", "drinking"), ("생활용수", "domestic"), ("", "unknown"), ("기타", "unknown"),
])
def test_water_usage_mapping(raw, expected):
    result, _ = collect([page([row(용도=raw)], 1)])
    assert result.items[0].water_usage == expected


def test_uses_lot_address_when_road_address_missing():
    result, _ = collect([page([row(도로명주소="")], 1)])
    assert result.items[0].address == "TEST 경기도 수원시 장안구 천천동 300번지"


def test_excludes_invalid_coordinates():
    rows = [row("A"), row("B", 위도=""), row("C", 경도="200")]
    result, _ = collect([page(rows, 3)])
    assert len(result.items) == 1
    assert result.excluded == {"invalid_coordinates": 2}


def test_same_input_gives_same_id():
    first, _ = collect([page([row()], 1)])
    second, _ = collect([page([row()], 1)])
    assert first.items[0].id == second.items[0].id


def test_rejects_missing_key():
    with pytest.raises(provider.ProviderError):
        provider.collect_water_facilities("", fetch=lambda key, index: page([row()], 1))


def test_rejects_when_nothing_valid():
    with pytest.raises(provider.ProviderError):
        collect([page([row(위도="abc")], 1)])


def test_rejects_count_change_during_collection():
    with pytest.raises(provider.ProviderError):
        collect([page([row("A")], 2), page([row("B")], 3)])
