"""Read-only check of a running Compose stack; never inserts records."""
import json
import os
from urllib.error import HTTPError
from urllib.request import Request, urlopen

base = os.environ.get("SMOKE_BASE_URL", "http://127.0.0.1:8080")


def get(path):
    with urlopen(base + path, timeout=10) as response:
        return json.load(response)


with urlopen(base, timeout=10) as response:
    assert 'id="root"' in response.read().decode()
assert get("/api/health/ready")["database"] == "connected"
for kind in ("shelters", "incidents", "facilities"):
    body = get(f"/api/{kind}")
    assert body["meta"]["status"] in ("ready", "not_loaded")
    assert isinstance(body["items"], list)
request = Request(
    base + "/api/routes/compare",
    data=json.dumps({"origin": {"longitude": 127, "latitude": 37},
                     "shelter_ids": ["contract-test-only"]}).encode(),
    headers={"Content-Type": "application/json"},
)
try:
    urlopen(request, timeout=10)
except HTTPError as error:
    assert error.code == 501, error.code
else:
    raise AssertionError("Provider integration changed: update the route smoke contract.")
print("PASS: web → API → database; empty-data status and unimplemented routing checked.")
