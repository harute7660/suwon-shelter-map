"""Read-only checks for the built presentation server; no provider API calls."""
import json
import os
from html.parser import HTMLParser
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

base = os.environ.get("SMOKE_BASE_URL", "http://127.0.0.1:8080").rstrip("/")


def request(path, *, status=200, data=None, headers=None):
    query = Request(base + path, data=data, headers=headers or {})
    try:
        response = urlopen(query, timeout=15)
    except HTTPError as error:
        response = error
    with response:
        body = response.read()
        assert response.status == status, (path, response.status)
        return body, response.headers


class Assets(HTMLParser):
    def __init__(self):
        super().__init__()
        self.paths = set()

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        path = attributes.get("src") if tag == "script" else attributes.get("href") if tag == "link" else None
        if path and path.startswith("/assets/"):
            self.paths.add(path)


html, headers = request("/")
assert 'id="root"' in html.decode(), "Missing application shell"
assert "no-cache" in headers.get("Cache-Control", ""), "HTML must revalidate after a rebuild"
assert b"/@vite/client" not in html and b"/src/main.tsx" not in html, "Development server is still running"
assert request("/presentation/deep-link?check=1")[0] == html, "SPA fallback failed"
assert request("/healthz")[0].strip() == b"ok"

assets = Assets()
assets.feed(html.decode())
assert any(urlsplit(path).path.endswith(".js") for path in assets.paths), "Missing built JavaScript"
assert any(urlsplit(path).path.endswith(".css") for path in assets.paths), "Missing built CSS"
for path in sorted(assets.paths):
    body, headers = request(path)
    assert body and "text/html" not in headers.get("Content-Type", ""), path
    assert "immutable" in headers.get("Cache-Control", ""), path

for path in ("/data/regions/index.json", "/data/regions/water-access/11110.json"):
    body, headers = request(path)
    assert "application/json" in headers.get("Content-Type", ""), path
    assert json.loads(body)["type"] == "FeatureCollection", path
    assert "no-cache" in headers.get("Cache-Control", ""), path

for path in ("/assets/__missing__.js", "/data/regions/__missing__.json", "/data/__missing__", "/__missing__.json"):
    body, _ = request(path, status=404)
    assert body != html, path

body, headers = request("/api/__missing__.json", status=404)
assert "application/json" in headers.get("Content-Type", "")
assert json.loads(body)["detail"] == "Not Found", "API path became an asset or SPA response"

# The echoed validation input proves the proxy retained the query string.
body, _ = request("/api/pois?longitude=127.0358&latitude=37.3005&radius_m=0", status=422)
errors = json.loads(body)["detail"]
assert any(error["loc"] == ["query", "radius_m"] and str(error["input"]) == "0" for error in errors)

# The known invalid coordinate stops before TMAP; the typed error proves that the
# POST body and application/json header reached FastAPI intact.
body, _ = request(
    "/api/routes/compare",
    status=422,
    data=json.dumps({"origin": {"longitude": 200, "latitude": 37}}).encode(),
    headers={"Content-Type": "application/json"},
)
errors = json.loads(body)["detail"]
assert any(error["loc"] == ["body", "origin", "longitude"] and error["input"] == 200 for error in errors)
print("PASS: built assets, SPA fallback, static JSON, real 404s, and API query/body forwarding.")
