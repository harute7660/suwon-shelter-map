"""Build keyless administrative-area statistics from checked-in public snapshots.

Install requirements-regions.txt in a separate build environment, then pass the
pinned original boundary GeoJSON. No service credentials or live API is used.
Counts use original geometry. Simplification applies ONLY to display polygons.
"""
from __future__ import annotations

import argparse
from collections import Counter, defaultdict
from datetime import datetime, timezone
import gzip
import hashlib
import json
from pathlib import Path
import re

import numpy as np
from pyproj import Transformer
from shapely import make_valid, points, set_precision
from shapely.geometry import MultiPolygon, Polygon, mapping, shape
from shapely.ops import transform, unary_union
from shapely.strtree import STRtree

ROOT = Path(__file__).resolve().parents[1]
KINDS = ("shelter", "water", "fuel", "convenience", "supermarket", "pharmacy", "hospital")
BOUNDARY_COMMIT = "d5d5a821c8de6cc337d47eeca604d7af76271c9b"
BOUNDARY_SHA256 = "843ece3a0b3429742cd4a1b699cc13987a88b5e5401f382e7fdaaa194ea5e605"
BOUNDARY_DATE = "2026-10-01"
BOUNDARY_REPO = "https://github.com/vuski/admdongkor"
BOUNDARY_URL = f"https://raw.githubusercontent.com/vuski/admdongkor/{BOUNDARY_COMMIT}/ver20261001/HangJeongDong_ver20261001.geojson"
ATTRIBUTION = (
    "본 데이터는 통계청 통계지리정보서비스(SGIS, https://sgis.kostat.go.kr)에서 "
    "공공누리 제1유형으로 개방한 행정동 경계를 가공한 것이며(가공: vuski/admdongkor, "
    "https://github.com/vuski/admdongkor), CC BY 4.0으로 배포됩니다. "
    "대피소 찾기: 경계 단순화·지역별 시설 수 집계."
)
TO_METERS = Transformer.from_crs("EPSG:4326", "EPSG:5179", always_xy=True).transform
TO_WGS84 = Transformer.from_crs("EPSG:5179", "EPSG:4326", always_xy=True).transform


def json_write(path: Path, value: object):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False) + "\n", encoding="utf-8")


def polygonal(geometry):
    """Retain polygonal pieces after repairing an invalid source geometry."""
    valid = geometry if geometry.is_valid else make_valid(geometry)
    if isinstance(valid, (Polygon, MultiPolygon)):
        return valid
    pieces = []
    for part in valid.geoms:
        if isinstance(part, Polygon):
            pieces.append(part)
        elif isinstance(part, MultiPolygon):
            pieces.extend(part.geoms)
    if not pieces:
        raise ValueError("Boundary has no polygonal area")
    return unary_union(pieces)


def display_name(name: str) -> str:
    # Source uses 수원시장안구. Add a space only between a city and its district.
    return re.sub(r"^(.+?시)(.+구)$", r"\1 \2", name)


def assign_points(geometries, codes: list[str], coordinates: list[list[float]]):
    """Each point belongs to at most one area; outside points are never guessed.

    covers includes points on an exact shared boundary. Ties are deterministic:
    select the lexicographically smallest administrative code and report them.
    """
    if not coordinates:
        return [], 0
    hits = STRtree(geometries).query(points(np.asarray(coordinates)), predicate="covered_by")
    result: list[int | None] = [None] * len(coordinates)
    multiple: set[int] = set()
    for point_index, geometry_index in zip(*hits):
        old = result[int(point_index)]
        if old is not None:
            multiple.add(int(point_index))
        if old is None or codes[int(geometry_index)] < codes[old]:
            result[int(point_index)] = int(geometry_index)
    return result, len(multiple)


def load_snapshot(directory: Path, name: str, expected_hash: str):
    payload = (directory / f"{name}.json.gz").read_bytes()
    if hashlib.sha256(payload).hexdigest() != expected_hash:
        raise ValueError(f"Snapshot checksum mismatch: {name}")
    snapshot = json.loads(gzip.decompress(payload))
    ids = [item["id"] for item in snapshot["items"]]
    if len(ids) != len(set(ids)):
        raise ValueError(f"Duplicate source IDs: {name}")
    return snapshot


def make_feature(code, name, parent_code, parent_name, province, geometry, counts, children_count=0, tolerance=25):
    projected = polygonal(transform(TO_METERS, geometry))
    area_km2 = projected.area / 1_000_000
    if area_km2 <= 0:
        raise ValueError(f"Empty area: {code}")
    # Largest component gives a label on the main land mass rather than the sea.
    main = max(projected.geoms, key=lambda item: item.area) if isinstance(projected, MultiPolygon) else projected
    center = transform(TO_WGS84, main.representative_point())
    simplified = projected.simplify(tolerance, preserve_topology=True)
    display = set_precision(transform(TO_WGS84, simplified), grid_size=0.000001)
    display = polygonal(display)
    return {
        "type": "Feature", "id": code,
        "bbox": [round(value, 6) for value in geometry.bounds],
        "properties": {
            "code": code, "name": name, "parent_code": parent_code,
            "parent_name": parent_name, "province": province,
            "area_km2": round(area_km2, 6),
            "center": [round(center.x, 6), round(center.y, 6)],
            "counts": {kind: int(counts.get(kind, 0)) for kind in KINDS},
            "children_count": children_count,
        },
        "geometry": mapping(display),
    }


def collection(features, meta):
    return {
        "type": "FeatureCollection", "meta": meta,
        "bbox": [min(f["bbox"][0] for f in features), min(f["bbox"][1] for f in features),
                 max(f["bbox"][2] for f in features), max(f["bbox"][3] for f in features)],
        "features": features,
    }


def build(raw_path: Path, output: Path, bundle_dir: Path):
    raw = raw_path.read_bytes()
    raw_hash = hashlib.sha256(raw).hexdigest()
    if raw_hash != BOUNDARY_SHA256:
        raise ValueError("Unexpected boundary checksum. Update provenance explicitly before rebuilding.")
    original = json.loads(raw)["features"]
    original.sort(key=lambda feature: str(feature["properties"]["adm_cd2"]))
    codes = [str(feature["properties"]["adm_cd2"]) for feature in original]
    if len(codes) != len(set(codes)) or not all(re.fullmatch(r"\d{10}", code) for code in codes):
        raise ValueError("Administrative dong codes must be unique ten-digit MOIS codes")
    repaired = sum(not shape(feature["geometry"]).is_valid for feature in original)
    geometries = [polygonal(shape(feature["geometry"])) for feature in original]
    manifest = json.loads((bundle_dir / "manifest.json").read_text(encoding="utf-8"))["datasets"]
    poi_manifest = json.loads((bundle_dir / "pois-manifest.json").read_text(encoding="utf-8"))
    snapshots = {name: load_snapshot(bundle_dir, name, info["sha256"])
                 for name, info in {**manifest, "pois": poi_manifest}.items()}
    records = []
    for name, snapshot in snapshots.items():
        for item in snapshot["items"]:
            kind = "shelter" if name == "shelters" else item.get("category", item.get("kind"))
            if kind not in KINDS:
                continue
            records.append((name, kind, item))
    coordinates = [[item["location"]["longitude"], item["location"]["latitude"]] for _, _, item in records]
    assignments, multiple_count = assign_points(geometries, codes, coordinates)
    counts = [Counter() for _ in original]
    unmatched = Counter()
    unmatched_examples = []
    for (_, kind, item), index in zip(records, assignments):
        if index is None:
            unmatched[kind] += 1
            if len(unmatched_examples) < 30:
                unmatched_examples.append({"id": item["id"], "kind": kind, "location": item["location"]})
        else:
            counts[index][kind] += 1
    total = Counter(kind for _, kind, _ in records)
    matched = Counter()
    for value in counts:
        matched.update(value)
    if any(matched[kind] + unmatched[kind] != total[kind] for kind in KINDS):
        raise ValueError("Assignment counts do not reconcile")
    sources = []
    for name, snapshot in snapshots.items():
        meta = snapshot["meta"]
        source = {"kind": {"shelters": "shelter", "facilities": "water", "pois": "shops"}[name],
                  "source_url": meta["source_url"], "fetched_at": meta["fetched_at"]}
        if meta.get("data_date"):
            source["data_date"] = meta["data_date"]
        sources.append(source)
    meta = {
        "schema_version": 1, "boundary_date": BOUNDARY_DATE,
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "boundary_source": {"url": f"{BOUNDARY_REPO}/tree/{BOUNDARY_COMMIT}/ver20261001",
                            "provider": "통계청 SGIS · vuski/admdongkor",
                            "license": "CC BY 4.0 · SGIS 공공누리 제1유형",
                            "license_url": f"{BOUNDARY_REPO}/blob/{BOUNDARY_COMMIT}/LICENSE-DATA"},
        "attribution": ATTRIBUTION,
        "sources": sources, "coverage": "전국",
        "note": "등록시설 수 · 현재 개방 여부나 안전도를 뜻하지 않습니다.",
        "count_basis": "저장된 전체 시설 좌표를 원본 행정동 경계로 집계. 반경 제한 없음.",
        "totals": {kind: int(matched[kind]) for kind in KINDS},
        "unmatched": {kind: int(unmatched[kind]) for kind in KINDS},
    }
    group = defaultdict(list)
    for index, feature in enumerate(original):
        group[str(feature["properties"]["sgg"])].append(index)
    districts = []
    for district_code, indices in sorted(group.items()):
        source = original[indices[0]]["properties"]
        province, district_name = source["sidonm"], display_name(source["sggnm"])
        district_counts = Counter()
        dong_features = []
        for index in indices:
            props = original[index]["properties"]
            district_counts.update(counts[index])
            dong_features.append(make_feature(codes[index], props["adm_nm"].split(" ")[-1],
                                              district_code, district_name, province,
                                              geometries[index], counts[index]))
        district_geometry = polygonal(unary_union([geometries[index] for index in indices]))
        districts.append(make_feature(district_code, district_name, source["sido"], province, province,
                                      district_geometry, district_counts, len(indices), tolerance=80))
        json_write(output / "dongs" / f"{district_code}.json", collection(dong_features, meta))
    json_write(output / "index.json", collection(districts, meta))
    report = {
        "boundary_url": BOUNDARY_URL, "boundary_sha256": raw_hash,
        "district_count": len(districts), "dong_count": len(original),
        "input_counts": dict(total), "assigned_counts": dict(matched), "unmatched_counts": dict(unmatched),
        "boundary_tie_count": multiple_count, "repaired_geometry_count": repaired,
        "unmatched_examples": unmatched_examples,
        "display_simplification_m": {"district": 80, "dong": 25},
        "coordinate_decimals": 6,
        "source_hashes": {name: entry["sha256"] for name, entry in {**manifest, "pois": poi_manifest}.items()},
    }
    json_write(output / "build-report.json", report)
    print(json.dumps({key: report[key] for key in ("district_count", "dong_count", "input_counts", "assigned_counts", "unmatched_counts", "boundary_tie_count", "repaired_geometry_count")}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("boundary", type=Path, help="Pinned original 20261001 GeoJSON")
    parser.add_argument("--output", type=Path, default=ROOT / "frontend/public/data/regions")
    parser.add_argument("--bundle-dir", type=Path, default=ROOT / "backend/public_data")
    args = parser.parse_args()
    build(args.boundary, args.output, args.bundle_dir)
