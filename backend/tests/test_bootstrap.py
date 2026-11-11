import gzip
import hashlib
import json
from pathlib import Path
from unittest.mock import Mock

import pytest

from app import bootstrap, db


def test_bundled_records_are_real_complete_and_keep_collection_dates():
    shelters, source, timestamp = bootstrap.load_bundle("shelters")
    assert len(shelters) == 17233
    assert source == "https://www.data.go.kr/data/15155067/openapi.do"
    assert timestamp.isoformat() == "2026-11-03T09:31:40.632273+00:00"
    facilities, source, timestamp = bootstrap.load_bundle("facilities")
    assert len(facilities) == 3290
    assert source == "https://www.safetydata.go.kr/disaster-data/view?dataSn=89"
    assert timestamp.isoformat() == "2026-11-07T04:20:29.931739+00:00"
    assert all(f["kind"] == "water" and f["water_usage"] == "unknown" for f in facilities)
    for item in shelters + facilities:
        assert 124 <= item["location"]["longitude"] <= 132
        assert 32 <= item["location"]["latitude"] <= 40


def test_empty_database_gets_both_datasets_without_refreshing_timestamps(monkeypatch):
    monkeypatch.setattr(db, "snapshot_kinds", lambda: set())
    insert = Mock(return_value=True)
    monkeypatch.setattr(db, "insert_snapshot_if_missing", insert)
    assert bootstrap.seed_missing_datasets() == {"facilities": 3290, "shelters": 17233}
    assert insert.call_count == 2
    assert insert.call_args_list[0].args[3].year == 2026


def test_existing_datasets_even_empty_ones_are_not_replaced(monkeypatch):
    monkeypatch.setattr(db, "snapshot_kinds", lambda: {"shelters", "facilities"})
    load = Mock()
    monkeypatch.setattr(bootstrap, "load_bundle", load)
    assert bootstrap.seed_missing_datasets(Path("does-not-exist")) == {}
    load.assert_not_called()


def test_partial_database_only_gets_missing_kind(monkeypatch):
    monkeypatch.setattr(db, "snapshot_kinds", lambda: {"shelters", "incidents"})
    insert = Mock(return_value=True)
    monkeypatch.setattr(db, "insert_snapshot_if_missing", insert)
    assert bootstrap.seed_missing_datasets() == {"facilities": 3290}
    assert insert.call_args.args[0] == "facilities"


def test_racing_initializers_do_not_report_replacing_existing_rows(monkeypatch):
    monkeypatch.setattr(db, "snapshot_kinds", lambda: {"shelters"})
    monkeypatch.setattr(db, "insert_snapshot_if_missing", lambda *args: False)
    assert bootstrap.seed_missing_datasets() == {}


@pytest.mark.parametrize("corruption", ["checksum", "duplicate", "date", "source", "count"])
def test_corrupt_bundle_is_rejected_before_any_write(tmp_path, monkeypatch, corruption):
    manifest = json.loads((bootstrap.BUNDLE_DIR / "manifest.json").read_text(encoding="utf-8"))
    data = json.loads(gzip.decompress((bootstrap.BUNDLE_DIR / "facilities.json.gz").read_bytes()))
    entry = manifest["datasets"]["facilities"]
    if corruption == "duplicate":
        data["items"][1] = data["items"][0]
    elif corruption == "date":
        data["meta"]["fetched_at"] = entry["fetched_at"] = "2026-11-07T04:20:29"
    elif corruption == "source":
        data["meta"]["source_url"] = "https://example.org/not-the-source"
    elif corruption == "count":
        entry["count"] -= 1
    payload = gzip.compress(json.dumps(data).encode())
    entry["sha256"] = (
        "incorrect" if corruption == "checksum" else hashlib.sha256(payload).hexdigest()
    )
    (tmp_path / "manifest.json").write_text(json.dumps(manifest), encoding="utf-8")
    (tmp_path / "facilities.json.gz").write_bytes(payload)
    monkeypatch.setattr(db, "snapshot_kinds", lambda: {"shelters"})
    insert = Mock()
    monkeypatch.setattr(db, "insert_snapshot_if_missing", insert)
    with pytest.raises(ValueError):
        bootstrap.seed_missing_datasets(tmp_path)
    insert.assert_not_called()
