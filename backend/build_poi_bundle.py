"""Build a reproducible, keyless POI snapshot from the official nationwide CSV ZIP.

No geocoding, commercial place API, or guessed coordinates are used. Run this
offline against a downloaded source file; the input is never modified.
"""

import argparse
import csv
import gzip
import hashlib
import io
import json
import math
import re
import unicodedata
import zipfile
from collections import Counter, defaultdict
from datetime import date, datetime, timezone
from pathlib import Path

SOURCE_URL = "https://www.data.go.kr/data/15083033/fileData.do"
CATEGORY_CODES = {
    "G20405": "convenience",
    "G20404": "supermarket",
    "G21401": "fuel",
    "G21501": "pharmacy",
}
# Documented extension points, deliberately excluded from the published snapshot.
OPTIONAL_CATEGORY_CODES = {"G21001": "hardware"}
PRIORITY = {"convenience": 0, "supermarket": 1, "fuel": 2, "pharmacy": 3}
CAMPUS_NOTE = "사업장 주소 기준 위치입니다. 교내 실제 매장 위치는 확인이 필요합니다."
CONFLICT_NOTE = "같은 사업장의 서로 다른 좌표가 있어 실제 매장 위치 확인이 필요합니다."


def clean(value):
    return " ".join(unicodedata.normalize("NFKC", value or "").split())


def identity_text(value):
    """Normalize for comparison only; never rewrite a displayed legal/store name."""
    value = clean(value).casefold()
    value = re.sub(r"^(?:(?:\(주\)|주식회사|유한회사)\s*)+", "", value)
    return re.sub(r"\s+", "", value)


def display_name(name, branch):
    name, branch = clean(name), clean(branch)
    if not name:
        return ""
    if not branch or identity_text(branch) in identity_text(name):
        return name
    return f"{name} {branch}"


def distance_m(a, b):
    lat1, lat2 = math.radians(a[1]), math.radians(b[1])
    dlat, dlon = lat2 - lat1, math.radians(b[0] - a[0])
    x = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon / 2) ** 2
    return 12_742_017.6 * math.asin(min(1, math.sqrt(x)))


def normalize_row(row, counts):
    code = clean(row.get("상권업종소분류코드"))
    category = CATEGORY_CODES.get(code)
    if category is None:
        return None
    counts["selected_rows"] += 1
    source_id = clean(row.get("상가업소번호"))
    name = display_name(row.get("상호명"), row.get("지점명"))
    if not source_id or not name:
        counts["rejected_missing_id_or_name"] += 1
        return None
    try:
        lon, lat = float(row.get("경도", "")), float(row.get("위도", ""))
    except (ValueError, TypeError):
        counts["rejected_coordinates"] += 1
        return None
    if not (math.isfinite(lon) and math.isfinite(lat) and 124 <= lon <= 132 and 32 <= lat <= 40):
        counts["rejected_coordinates"] += 1
        return None
    address = clean(row.get("도로명주소")) or clean(row.get("지번주소"))
    if not address:
        counts["rejected_missing_address"] += 1
        return None
    # Unit information is part of identity, so different tenants/floors stay separate.
    unit = tuple(clean(row.get(k)) for k in ("동정보", "층정보", "호정보"))
    building = clean(row.get("건물명"))
    is_campus = "대학교" in building or "캠퍼스" in building or (
        "수원" in address and "광교산로 154-42" in address
    )
    return {
        "source_id": source_id,
        "name": name,
        "category": category,
        "address": address,
        "location": {"longitude": round(lon, 7), "latitude": round(lat, 7)},
        "position_note": CAMPUS_NOTE if is_campus else None,
        "unit": unit,
        "province": clean(row.get("시도명")),
    }


def coordinate(item):
    return item["location"]["longitude"], item["location"]["latitude"]


def merge_rows(rows):
    """Stable ID/identity deduplication with conservative spatial conflict handling."""
    counts = Counter({
        "rejected_missing_id_or_name": 0,
        "rejected_missing_address": 0,
        "rejected_coordinates": 0,
        "source_coordinate_conflicts": 0,
    })
    by_source = defaultdict(list)
    for row in rows:
        counts["input_rows"] += 1
        item = normalize_row(row, counts)
        if item:
            by_source[item["source_id"]].append(item)

    identities = defaultdict(list)
    for source_id in sorted(by_source):
        candidates = by_source[source_id]
        # This is a stable tie-break, not an assertion that one position is more accurate.
        candidates.sort(key=lambda p: (PRIORITY[p["category"]], json.dumps(p, sort_keys=True)))
        item = candidates[0]
        counts["duplicate_source_rows_removed"] += len(candidates) - 1
        if any(distance_m(coordinate(item), coordinate(other)) > 30 for other in candidates[1:]):
            item["position_note"] = CONFLICT_NOTE
            counts["source_coordinate_conflicts"] += 1
        # Only convenience/supermarket records can represent the same retail store.
        # A pharmacy stays independent even when its name/address matches a shop.
        family = (
            "retail" if item["category"] in {"convenience", "supermarket"}
            else item["category"]
        )
        key = (
            identity_text(item["name"]),
            identity_text(item["address"]),
            item["unit"],
            family,
        )
        identities[key].append(item)

    output = []
    duplicate_examples = []
    conflict_examples = []
    for key in sorted(identities):
        candidates = sorted(
            identities[key], key=lambda p: (PRIORITY[p["category"]], p["source_id"])
        )
        clusters = []
        for item in candidates:
            group = next(
                (g for g in clusters if distance_m(coordinate(g[0]), coordinate(item)) <= 30),
                None,
            )
            if group is None:
                clusters.append([item])
            else:
                group.append(item)
        if len(clusters) > 1:
            counts["identity_coordinate_conflicts"] += 1
            if len(conflict_examples) < 20:
                conflict_examples.append({
                    "name": candidates[0]["name"], "address": candidates[0]["address"]
                })
        for group in clusters:
            winner = group[0]
            source_ids = sorted(p["source_id"] for p in group)
            counts["duplicate_identity_rows_removed"] += len(group) - 1
            if len({p["category"] for p in group}) > 1:
                counts["category_conflicts_resolved"] += 1
            note = CONFLICT_NOTE if len(clusters) > 1 else next(
                (p["position_note"] for p in group if p["position_note"]), None
            )
            item = {
                "id": "sbiz:" + source_ids[0],
                "name": winner["name"],
                "category": winner["category"],
                "address": winner["address"],
                "location": winner["location"],
                "position_note": note,
                "source_ids": source_ids,
            }
            output.append(item)
            if len(group) > 1 and len(duplicate_examples) < 20:
                duplicate_examples.append({"name": item["name"], "source_ids": source_ids})
    output.sort(key=lambda item: item["id"])
    counts["output_rows"] = len(output)
    counts["position_review_rows"] = sum(bool(item["position_note"]) for item in output)
    report = {
        "counts": dict(sorted(counts.items())),
        "category_counts": dict(sorted(Counter(p["category"] for p in output).items())),
        "duplicate_examples": duplicate_examples,
        "coordinate_conflict_examples": conflict_examples,
    }
    return output, report


def zip_rows(path):
    with zipfile.ZipFile(path) as archive:
        for entry in sorted(archive.infolist(), key=lambda e: e.filename):
            if not entry.filename.lower().endswith(".csv"):
                continue
            with archive.open(entry) as stream:
                yield from csv.DictReader(io.TextIOWrapper(stream, encoding="utf-8-sig"))


def encode_snapshot(items, meta):
    data = json.dumps({"meta": meta, "items": items}, ensure_ascii=False, separators=(",", ":"))
    return gzip.compress(data.encode("utf-8"), compresslevel=9, mtime=0)


def build_bundle(source, output, data_date, fetched_at):
    date.fromisoformat(data_date)
    if datetime.fromisoformat(fetched_at).tzinfo is None:
        raise ValueError("fetched_at must contain a timezone")
    items, report = merge_rows(zip_rows(source))
    if not items:
        raise ValueError("No valid target-category POIs found in source ZIP")
    meta = {"source_url": SOURCE_URL, "fetched_at": fetched_at, "data_date": data_date}
    payload = encode_snapshot(items, meta)
    with source.open("rb") as stream:
        source_checksum = hashlib.file_digest(stream, "sha256").hexdigest()
    manifest = {
        "schema_version": 1,
        "count": len(items),
        "sha256": hashlib.sha256(payload).hexdigest(),
        **meta,
        "provider": "소상공인시장진흥공단",
        "license": "이용허락범위 제한 없음",
        "license_url": SOURCE_URL,
        "rawzipsha256": source_checksum,
        "category_codes": CATEGORY_CODES,
        "category_counts": report["category_counts"],
        "cleanup_counts": report["counts"],
    }
    output.mkdir(parents=True, exist_ok=True)
    (output / "pois.json.gz").write_bytes(payload)
    (output / "pois-manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    (output / "poi-cleanup-report.json").write_text(
        json.dumps({**meta, **report}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    return manifest


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("--output", type=Path, default=Path(__file__).parent / "public_data")
    parser.add_argument(
        "--data-date", required=True, help="Source reference date, not download date"
    )
    parser.add_argument("--fetched-at", help="ISO8601 download time; defaults to source file mtime")
    args = parser.parse_args()
    timestamp = args.fetched_at or datetime.fromtimestamp(
        args.source.stat().st_mtime, tz=timezone.utc
    ).isoformat()
    result = build_bundle(args.source, args.output, args.data_date, timestamp)
    print(json.dumps(result, ensure_ascii=False, indent=2))
