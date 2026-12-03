"""Preview the APK's local site and identical XYZ tile responses over loopback."""
import argparse
import bisect
import gzip
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

from packed_tiles import HEADER, MAGIC, RECORD, tile_key


class TileReader:
    def __init__(self, directory):
        raw = (directory / "tiles.idx").read_bytes()
        magic, count = HEADER.unpack_from(raw)
        if magic != MAGIC or len(raw) != HEADER.size + RECORD.size * (count + 1):
            raise ValueError("Invalid tile index")
        self.keys, self.offsets = zip(*RECORD.iter_unpack(raw[HEADER.size:]))
        self.path = directory / "tiles.pack"
        if self.offsets[-1] != self.path.stat().st_size:
            raise ValueError("Truncated tile pack")

    def get(self, z, x, y):
        key = tile_key(z, x, y)
        index = bisect.bisect_left(self.keys, key)
        if self.keys[index] != key:
            return b""
        with self.path.open("rb") as stream:
            stream.seek(self.offsets[index])
            return gzip.decompress(stream.read(self.offsets[index + 1] - self.offsets[index]))


class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        path = urlsplit(self.path).path
        if not path.startswith("/tiles/"):
            return super().do_GET()
        match = re.fullmatch(r"/tiles/(\d{1,2})/(\d{1,5})/(\d{1,5})\.pbf", path)
        if not match or self.server.tiles is None:
            return self.send_error(404)
        try:
            tile = self.server.tiles.get(*(int(part) for part in match.groups()))
        except ValueError:
            return self.send_error(404)
        self.send_response(200)
        self.send_header("Content-Type", "application/vnd.mapbox-vector-tile")
        self.send_header("Content-Length", str(len(tile)))
        self.end_headers()
        self.wfile.write(tile)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--site", type=Path, default=Path(__file__).resolve().parents[1] / "frontend/mobile/dist")
    parser.add_argument("--port", type=int, default=8097)
    args = parser.parse_args()
    with ThreadingHTTPServer(("127.0.0.1", args.port), partial(Handler, directory=str(args.site))) as server:
        directory = args.site / "data/basemap"
        server.tiles = TileReader(directory) if (directory / "tiles.idx").exists() else None
        print(f"http://127.0.0.1:{server.server_port}", flush=True)
        server.serve_forever()
