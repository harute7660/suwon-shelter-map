import gzip
import json

import pytest

from build_poi_bundle import CAMPUS_NOTE, HOSPITAL_CATEGORY_NAMES, encode_snapshot, merge_rows


def row(source="A", name="GS25", branch="경기대점", code="G20405", **changes):
    data = {
        "상가업소번호": source,
        "상호명": name,
        "지점명": branch,
        "상권업종소분류코드": code,
        "도로명주소": "경기도 수원시 장안구 광교산로140번길 3",
        "경도": "127.030532096283",
        "위도": "37.2999591859666",
        "층정보": "1",
    }
    data.update(changes)
    return data


def test_duplicate_identity_keeps_ids_and_prefers_convenience_over_supermarket():
    items, report = merge_rows([
        row("B", code="G20404"),
        row("A", name="GS25 경기대점", branch="경기대점"),
        row("C", name="GS25경기대점", branch=""),
    ])
    assert len(items) == 1
    assert items[0]["id"] == "sbiz:A"
    assert items[0]["source_ids"] == ["A", "B", "C"]
    assert items[0]["category"] == "convenience"
    assert items[0]["name"] == "GS25 경기대점"
    assert report["counts"]["duplicate_identity_rows_removed"] == 2


def test_shared_coordinate_does_not_merge_tenants_branches_or_floors():
    items, _ = merge_rows([
        row("A"),
        row("B", name="CU"),
        row("C", branch="경기대후문점"),
        row("D", **{"층정보": "2"}),
        row("E", **{"호정보": "102"}),
        row("F", **{"도로명주소": "경기도 수원시 장안구 광교산로140번길 5"}),
    ])
    assert len(items) == 6


def test_legal_prefix_only_affects_identity_not_display():
    items, _ = merge_rows([
        row("A", name="(주)한미석유성광주유소", branch="", code="G21401"),
        row("B", name="한미석유성광주유소", branch="", code="G21401"),
    ])
    assert len(items) == 1
    assert items[0]["name"] == "(주)한미석유성광주유소"


@pytest.mark.parametrize("coordinate", ["", "nan", "inf", "0", "abc", "180"])
def test_invalid_coordinates_are_rejected(coordinate):
    items, report = merge_rows([row(**{"경도": coordinate})])
    assert items == []
    assert report["counts"]["rejected_coordinates"] == 1


def test_missing_address_is_rejected_but_lot_address_can_be_used():
    items, report = merge_rows([
        row("A", **{"도로명주소": "", "지번주소": ""}),
        row("B", **{"도로명주소": "", "지번주소": "경기도 수원시 이의동 산94-6"}),
    ])
    assert len(items) == 1
    assert items[0]["address"] == "경기도 수원시 이의동 산94-6"
    assert report["counts"]["rejected_missing_address"] == 1


def test_coordinate_conflict_is_not_silently_merged_or_relocated():
    original = row("A")
    second = row("B", **{"경도": "127.05"})
    items, report = merge_rows([original, second])
    assert len(items) == 2
    assert {p["location"]["longitude"] for p in items} == {127.0305321, 127.05}
    assert all("서로 다른 좌표" in p["position_note"] for p in items)
    assert report["counts"]["identity_coordinate_conflicts"] == 1


def test_campus_point_keeps_source_coordinates_and_discloses_uncertainty():
    items, _ = merge_rows([row(
        name="세븐일레븐경기드림", branch="타워점",
        **{"도로명주소": "경기도 수원시 영통구 광교산로 154-42",
           "경도": "127.03981489656", "위도": "37.3003979351624"},
    )])
    assert items[0]["position_note"] == CAMPUS_NOTE
    assert items[0]["location"] == {"longitude": 127.0398149, "latitude": 37.3003979}


def test_only_requested_categories_are_included_and_output_is_deterministic():
    rows = [row("B"), row("A"), row("C", code="G21501"), row("D", code="G21001")]
    items, _ = merge_rows(rows)
    reversed_items, _ = merge_rows(reversed(rows))
    assert items == reversed_items
    assert len(items) == 2
    assert {item["category"] for item in items} == {"convenience", "pharmacy"}
    meta = {"data_date": "2026-09-30", "fetched_at": "2026-11-11T07:28:25+00:00"}
    payload = encode_snapshot(items, meta)
    assert payload == encode_snapshot(reversed_items, meta)
    assert json.loads(gzip.decompress(payload))["items"] == items


def test_duplicate_source_id_does_not_create_multiple_points():
    items, report = merge_rows([row("A"), row("A")])
    assert len(items) == 1
    assert items[0]["source_ids"] == ["A"]
    assert report["counts"]["duplicate_source_rows_removed"] == 1


def test_pharmacy_duplicates_merge_but_never_merge_with_same_named_retail_store():
    original_retail = row("A", name="한마음", branch="")
    items, report = merge_rows([
        original_retail,
        row("B", name="한마음", branch="", code="G21501"),
        row("C", name="한마음", branch="", code="G21501"),
    ])
    assert len(items) == 2
    retail = next(item for item in items if item["category"] == "convenience")
    pharmacy = next(item for item in items if item["category"] == "pharmacy")
    assert retail == merge_rows([original_retail])[0][0]
    assert pharmacy["source_ids"] == ["B", "C"]
    assert report["counts"]["duplicate_identity_rows_removed"] == 1


@pytest.mark.parametrize("code,name", list(HOSPITAL_CATEGORY_NAMES.items()))
def test_hospital_and_clinic_categories_keep_original_subcategory(code, name):
    items, _ = merge_rows([row(
        name="한마음의원", branch="", code=code, **{"상권업종소분류명": name},
    )])
    assert len(items) == 1
    assert items[0]["category"] == "hospital"
    assert items[0]["subcategory"] == name


@pytest.mark.parametrize("code", [
    "Q10103", "Q10104", "Q10105", "Q10210", "Q10211", "Q10212", "M11101", "Q10402", "G21502",
])
def test_non_general_medical_categories_are_excluded(code):
    items, _ = merge_rows([row(name="기관 이름에 병원이 들어가도", code=code)])
    assert items == []


def test_hospital_deduplication_is_independent_and_does_not_change_existing_rows():
    existing = [
        row("A", name="한마음", branch=""),
        row("B", name="한마음", branch="", code="G21501"),
    ]
    hospitals = [
        row("C", name="한마음", branch="", code="Q10102", **{"상권업종소분류명": "일반병원"}),
        row("D", name="한마음", branch="", code="Q10102", **{"상권업종소분류명": "일반병원"}),
    ]
    items, report = merge_rows(existing + hospitals)
    assert [item for item in items if item["category"] != "hospital"] == merge_rows(existing)[0]
    hospital = next(item for item in items if item["category"] == "hospital")
    assert hospital["source_ids"] == ["C", "D"]
    assert hospital["subcategory"] == "일반병원"
    assert all("subcategory" not in item for item in items if item["category"] != "hospital")
    assert report["counts"]["duplicate_identity_rows_removed"] == 1


@pytest.mark.parametrize("name", [
    "강동맑은치과의원", "청우한방병원", "블루힐요양병원", "한마음동물병원",
])
def test_explicit_excluded_medical_names_are_rejected_even_with_general_code(name):
    items, report = merge_rows([row(name=name, branch="", code="Q10102")])
    assert items == []
    assert report["counts"]["rejected_hospital_name_conflict"] == 1
    assert report["excluded_medical_name_examples"][0]["name"] == name


@pytest.mark.parametrize("name", ["대한의원", "행복한의원", "연세속편한의원"])
def test_ambiguous_korean_name_substrings_do_not_remove_general_clinics(name):
    items, report = merge_rows([row(name=name, branch="", code="Q10209")])
    assert len(items) == 1
    assert items[0]["name"] == name
    assert report["counts"]["rejected_hospital_name_conflict"] == 0
