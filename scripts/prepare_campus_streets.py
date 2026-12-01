"""Refresh the licensed campus reference layer from a saved OSM API map XML."""
import argparse
import json
from pathlib import Path
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]
CLASSES = {
    "major": {"motorway", "trunk", "primary", "secondary", "tertiary"},
    "street": {"unclassified", "residential", "living_street", "service"},
    "path": {"footway", "pedestrian", "steps", "cycleway", "path", "track"},
}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("xml", type=Path)
    parser.add_argument("--date", required=True, help="Date of source retrieval (YYYY-MM-DD)")
    args = parser.parse_args()
    osm = ElementTree.parse(args.xml).getroot()
    nodes = {n.get("id"): [float(n.attrib["lon"]), float(n.attrib["lat"])] for n in osm.findall("node")}
    b = osm.find("bounds").attrib
    ways = []
    for way in osm.findall("way"):
        tags = {t.attrib["k"]: t.attrib["v"] for t in way.findall("tag")}
        road = tags.get("highway", "").removesuffix("_link")
        group = next((group for group, members in CLASSES.items() if road in members), None)
        if not group or tags.get("access") in {"private", "no"} or tags.get("area") == "yes":
            continue
        points = [nodes[n.attrib["ref"]] for n in way.findall("nd")]
        if len(points) >= 2:
            ways.append({"class": group, "name": tags.get("name", ""), "points": points})
    result = {
        "attribution": "© OpenStreetMap contributors", "license": "ODbL 1.0",
        "license_url": "https://opendatacommons.org/licenses/odbl/1-0/",
        "source": "https://api.openstreetmap.org/api/0.6/map?bbox=" + ",".join(b[k] for k in ["minlon", "minlat", "maxlon", "maxlat"]),
        "date": args.date,
        "bounds": [float(b[k]) for k in ["minlon", "minlat", "maxlon", "maxlat"]],
        "ways": ways,
    }
    path = ROOT / "frontend/mobile/campus-streets.json"
    path.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Saved {len(ways)} ways ({path.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
