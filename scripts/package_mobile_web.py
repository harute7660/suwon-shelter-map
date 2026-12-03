"""Build a private-key-free, network-independent Android WebView asset directory."""
import argparse
import gzip
import hashlib
import html
import json
import math
import shutil
import subprocess
import tempfile
import unicodedata
from collections import defaultdict
from pathlib import Path
from urllib.parse import urlsplit
from packed_tiles import pack as pack_tiles

ROOT = Path(__file__).resolve().parents[1]
FRONT = ROOT / "frontend"
PUBLIC = FRONT / "public"
SNAPSHOTS = ROOT / "backend/public_data"
REGIONS = PUBLIC / "data/regions"


def read(path):
    return json.loads(path.read_bytes())


def write(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(json.dumps(value, ensure_ascii=False, separators=(",", ":")).encode("utf-8"))


def pack_notices(out):
    files = ("licenses/third-party.md", "data/LICENSE-boundaries.txt", "fonts/line-seed-kr/OFL.txt")
    notices = [
        "<h2>" + html.escape(name) + "</h2><pre>" + html.escape((out / name).read_text(encoding="utf-8")) + "</pre>"
        for name in files
    ]
    body = ('<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            '<title>출처와 라이선스</title><style>body{font:15px/1.65 system-ui,sans-serif;margin:20px;max-width:50rem}'
            'pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit}h2{font-size:17px}</style><h1>출처와 라이선스</h1>'
            '<p>대한민국 오프라인 도로·건물 지도 · © OpenStreetMap contributors. '
            '<a href="https://download.geofabrik.de/asia/south-korea.html">Geofabrik 대한민국 원본</a>. '
            '<a href="https://opendatacommons.org/licenses/odbl/1-0/">Open Database License 1.0</a>. '
            '가공 데이터는 앱의 data/basemap/tiles.pack 및 tiles.idx에 수록했습니다. '
            '각 타일은 순서대로 저장된 gzip 벡터 타일이며 색인은 XYZ 키와 파일 오프셋을 담습니다.</p>')
    (out / "licenses/index.html").write_text(body + "".join(notices) + "</html>", encoding="utf-8")


def pack_datasets(out, online_url):
    data = out / "data"
    manifest = read(SNAPSHOTS / "manifest.json")["datasets"]
    sources = {**manifest, "pois": read(SNAPSHOTS / "pois-manifest.json")}
    cells = defaultdict(lambda: defaultdict(list))
    for name, source in sources.items():
        compressed = (SNAPSHOTS / f"{name}.json.gz").read_bytes()
        if hashlib.sha256(compressed).hexdigest() != source["sha256"]:
            raise ValueError(f"{name} snapshot hash does not match manifest")
        items = json.loads(gzip.decompress(compressed))["items"]
        if len(items) != source["count"]:
            raise ValueError(f"Incomplete {name} snapshot")
        for item in items:
            lon, lat = item["location"]["longitude"], item["location"]["latitude"]
            group = "places" if name == "pois" else "civil"
            kind = item.get("kind") or item.get("category") or "shelter"
            key = f"{math.floor(lon * 8)}_{math.floor(lat * 8)}"
            # Preserve coordinates and the source-provided caution verbatim.
            cells[key][group].append([item["id"], item["name"], kind, lon, lat,
                                      item.get("address") or "", item.get("position_note") or ""])
        print(f"{name}: {len(items):,} facilities", flush=True)
    # Map each adjacent character pair to existing cell files. A query only
    # opens cells that can contain all its pairs; addresses stay in one place.
    search_files = []
    search_pairs = defaultdict(list)
    for key, groups in sorted(cells.items()):
        for group, items in groups.items():
            filename = f"cells/{key}-{group}.json"
            file_id = len(search_files)
            search_files.append(filename)
            pairs = set()
            for row in items:
                for field in (row[1], row[5]):
                    field = "".join(unicodedata.normalize("NFKC", field).lower().split())
                    pairs.update(field[i:i+2] for i in range(len(field)-1))
            for pair in pairs:
                search_pairs[pair].append(file_id)
            write(data / filename, items)
    # Shard the dictionary so a phone need not load the entire national index.
    buckets = [dict() for _ in range(64)]
    for pair, file_ids in search_pairs.items():
        buckets[(ord(pair[0]) * 31 + ord(pair[1])) % 64][pair] = file_ids
    write(data / "search/files.json", search_files)
    for index, bucket in enumerate(buckets):
        write(data / f"search/{index}.json", bucket)

    regions = read(REGIONS / "index.json")
    shutil.copytree(REGIONS, data / "regions")
    # The district boundaries were simplified when the distribution data was generated.
    # Drop statistics and reduce coordinate precision for the low-zoom land silhouette.
    def compact(coordinates):
        if isinstance(coordinates[0], (float, int)):
            return [round(value, 4) for value in coordinates]
        return [compact(part) for part in coordinates]
    write(data / "basemap/land.geojson", {"type": "FeatureCollection", "features": [
        {"type": "Feature", "properties": {}, "geometry": {
            "type": f["geometry"]["type"], "coordinates": compact(f["geometry"]["coordinates"])}}
        for f in regions["features"]]})
    # Scope the heavy district polygon data to the visible neighborhood.
    districts = []
    areas = []
    for feature in regions["features"]:
        p = feature["properties"]
        districts.append({"code": p["code"], "name": p["parent_name"] + " " + p["name"], "bounds": feature["bbox"]})
        areas.append([p["parent_name"] + " " + p["name"], *p["center"]])
        dongs = read(REGIONS / "dongs" / (p["code"] + ".json"))["features"]
        shapes = []
        for dong in dongs:
            d = dong["properties"]
            areas.append([d["province"] + " " + d["parent_name"] + " " + d["name"], *d["center"]])
            geometry = dong["geometry"]
            polygons = geometry["coordinates"] if geometry["type"] == "MultiPolygon" else [geometry["coordinates"]]
            shapes.append({"name": d["name"], "center": d["center"], "bounds": dong["bbox"], "polygons": polygons})
        write(data / "areas" / (p["code"] + ".json"), shapes)
    write(data / "areas.json", areas)
    write(data / "manifest.json", {
        "sources": {name: {k: v for k, v in s.items() if k in ("source_url", "fetched_at", "count", "data_date", "provider", "license")} for name, s in sources.items()},
        "bounds": regions["bbox"], "districts": districts, "boundaryDate": regions["meta"]["boundary_date"],
        "cells": {key: list(groups) for key, groups in cells.items()}, "onlineURL": online_url,
    })
    shutil.copy2(FRONT / "mobile/campus-streets.json", data / "campus-streets.json")
    shutil.copy2(REGIONS / "LICENSE-DATA.txt", data / "LICENSE-boundaries.txt")
    shutil.copy2(SNAPSHOTS / "facilities.json.gz", data / "facilities-source.json.gz")
    for folder in ("images/emergency/thumb", "images/emergency/detail", "images/preparedness", "fonts/line-seed-kr"):
        shutil.copytree(PUBLIC / folder, out / folder)
    pack_notices(out)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=FRONT / "mobile/dist")
    parser.add_argument("--basemap", type=Path, help="Nationwide vector MBTiles for the Android APK")
    parser.add_argument("--online-url", default="", help="Optional deployed HTTPS website, e.g. https://map.example.org/")
    args = parser.parse_args()
    if args.online_url:
        parsed = urlsplit(args.online_url)
        if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password or parsed.fragment or parsed.query:
            parser.error("--online-url must be a public HTTPS website URL without credentials, query or fragment")
    out = args.out.resolve()
    marker = ".shelter-mobile-build"
    if out.exists() and any(out.iterdir()) and not (out / marker).is_file():
        parser.error(f"Output directory is not empty or owned by this build: {out}")
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".shelter-mobile-", dir=out.parent) as temporary:
        target = Path(temporary) / "site"
        subprocess.run(["node", "node_modules/typescript/bin/tsc", "-p", "mobile/tsconfig.json"], cwd=FRONT, check=True)
        subprocess.run(["node", "node_modules/vite/bin/vite.js", "build", "--config", "vite.mobile.config.ts",
                        "--outDir", str(target)], cwd=FRONT, check=True)
        pack_datasets(target, args.online_url)
        if args.basemap:
            pack_tiles(args.basemap, target / "data/basemap")
        else:
            write(target / "data/basemap/metadata.json", {"available": False})
        (target / marker).touch()
        previous = Path(temporary) / "previous"
        if out.exists():
            # Existing path is an explicitly verified previous generated build.
            out.rename(previous)
        try:
            target.rename(out)
        except OSError:
            if previous.exists() and not out.exists():
                previous.rename(out)
            raise
    print(f"Android WebView assets: {out}", flush=True)


if __name__ == "__main__":
    main()
