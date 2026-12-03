"""Pack MBTiles into seekable APK assets. Index entries are little-endian (XYZ key, byte offset)."""
import gzip
import json
import sqlite3
import struct
from contextlib import closing

MAGIC = b"SMTILE1\0"
HEADER = struct.Struct("<8sI")
RECORD = struct.Struct("<IQ")
MAX_ZOOM = 14


def tile_key(z, x, y):
    if not (0 <= z <= MAX_ZOOM and 0 <= x < 1 << z and 0 <= y < 1 << z):
        raise ValueError("Invalid XYZ coordinate")
    return ((4 ** z - 1) // 3) + (x << z) + y


def pack(source, directory):
    directory.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(source.resolve().as_uri() + "?mode=ro", uri=True)) as db:
        metadata = dict(db.execute("SELECT name,value FROM metadata"))
        if metadata.get("format") != "pbf":
            raise ValueError("Provide vector MBTiles (format=pbf)")
        entries = bytearray()
        last_key = -1
        with (directory / "tiles.pack").open("wb") as out:
            for z, x, row, payload in db.execute(
                "SELECT zoom_level,tile_column,tile_row,tile_data FROM tiles "
                "ORDER BY zoom_level,tile_column,tile_row DESC"
            ):
                key = tile_key(z, x, (1 << z) - 1 - row)
                if key <= last_key or not payload:
                    raise ValueError("Unordered, duplicate or empty tile")
                if not payload.startswith(b"\x1f\x8b"):
                    payload = gzip.compress(payload, mtime=0)
                if len(payload) > 16 * 1024 * 1024:
                    raise ValueError("Tile exceeds mobile reader limit")
                entries.extend(RECORD.pack(key, out.tell()))
                out.write(payload)
                last_key = key
            size = out.tell()
    count = len(entries) // RECORD.size
    if not count:
        raise ValueError("Empty MBTiles")
    entries.extend(RECORD.pack(0xffffffff, size))
    with (directory / "tiles.idx").open("wb") as idx:
        idx.write(HEADER.pack(MAGIC, count))
        idx.write(entries)
    info = {"available": True, "count": count, "bytes": size,
            "minzoom": int(metadata["minzoom"]), "maxzoom": int(metadata["maxzoom"]),
            "source": "© OpenStreetMap contributors", "license": "ODbL-1.0",
            "sourceURL": "https://download.geofabrik.de/asia/south-korea.html"}
    for key in ("bounds", "attribution", "osm_date", "osm_timestamp", "description"):
        if key in metadata:
            info[key] = metadata[key]
    if "planetiler:osm:osmosisreplicationtime" in metadata:
        info["osm_timestamp"] = metadata["planetiler:osm:osmosisreplicationtime"]
    (directory / "metadata.json").write_text(json.dumps(info, ensure_ascii=False), encoding="utf-8")
    print(f"Embedded map: {count:,} tiles, {size:,} bytes", flush=True)
