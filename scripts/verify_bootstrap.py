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
