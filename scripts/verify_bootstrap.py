"""Verify first-start public data via the running web proxy; no provider API calls."""
import json
import os
from pathlib import Path
from urllib.request import urlopen

base = os.environ.get("SMOKE_BASE_URL", "http://127.0.0.1:8080")
manifest = json.loads((Path(__file__).resolve().parents[1] / "backend/public_data/manifest.json").read_text(encoding="utf-8"))
for kind, entry in manifest["datasets"].items():
    with urlopen(base + f"/api/{kind}", timeout=15) as response:
        dataset = json.load(response)
    assert dataset["meta"]["status"] == "ready", kind
    assert dataset["meta"]["source_url"] == entry["source_url"], kind
    assert len(dataset["items"]) == entry["count"], kind
    print(f"PASS: {kind} {entry['count']} real records available without API keys")

with urlopen(base + "/api/pois?longitude=127.0358&latitude=37.3005&radius_m=2000", timeout=15) as response:
    pois = json.load(response)
assert pois["meta"]["status"] == "ready"
assert pois["meta"]["source_url"] == "https://www.data.go.kr/data/15083033/fileData.do"
assert {item["category"] for item in pois["items"]} == {"convenience", "supermarket", "fuel", "pharmacy", "hospital"}
assert all(item.get("subcategory") for item in pois["items"] if item["category"] == "hospital")
assert len({item["id"] for item in pois["items"]}) == pois["total"]
for name in ("경기드림타워", "미래주유소", "성광주유소", "참누리마트"):
    assert any(name in item["name"].replace(" ", "") for item in pois["items"]), name
print(f"PASS: {pois['total']} nearby public shops, including the verified campus examples")
