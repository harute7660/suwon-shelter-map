"""Build offline South Korea MBTiles from a Geofabrik extract and the Planetiler 0.11.1 release JAR.

Example: python scripts/offline_tiles/build.py south-korea.osm.pbf planetiler.jar korea.mbtiles
JDK 21+ is required. The build runs offline. For a newer OSM snapshot, provide its SHA-256
with --source-sha256. Assets retain © OpenStreetMap contributors, ODbL 1.0.

Input: https://download.geofabrik.de/asia/south-korea.html
Tool: https://github.com/onthegomap/planetiler/releases/tag/v0.11.1
"""

import argparse
from contextlib import closing
import hashlib
import os
from pathlib import Path
import shutil
import sqlite3
import subprocess
import tempfile


# Original Geofabrik snapshot reports 2026-12-01T20:58:13Z in its replication header.
OSM_SHA256 = "8639ccdfd65cc5068370fff167e123d36d85bab827a96fbfb2641ce3c0cae067"
JAR_SHA256 = "ab583af53394d7e0218b8af209e9beb94138e64089f4cac5d087aac8b56e2d81"
PROFILE = Path(__file__).with_name("ShelterTiles.java").resolve()


def verified(file, expected):
    with file.open("rb") as source:
        actual = hashlib.file_digest(source, "sha256").hexdigest()
    if actual != expected.lower():
        raise SystemExit(f"SHA-256 mismatch: {file}\nExpected {expected}, found {actual}")
    return file.resolve()


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("osm", type=Path)
    parser.add_argument("jar", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--source-sha256", default=OSM_SHA256)
    parser.add_argument("--java", default=shutil.which("java") or "java", help="JDK java executable")
    parser.add_argument("--threads", type=int, default=min(8, os.cpu_count() or 2))
    args = parser.parse_args()
    output = args.output.resolve()
    if output.exists() or output.suffix.lower() != ".mbtiles":
        parser.error("Choose a new output path ending in .mbtiles.")
    if args.threads < 1:
        parser.error("--threads must be positive")
    osm = verified(args.osm, args.source_sha256)
    jar = verified(args.jar, JAR_SHA256)
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="shelter-tiles-", dir=output.parent) as temp:
        # A relative output path keeps Windows drive letters out of Planetiler's archive URI.
        subprocess.run([
            args.java, f"-XX:ActiveProcessorCount={args.threads}", "-Xmx3200m",
            "--enable-native-access=ALL-UNNAMED", "-cp", str(jar), str(PROFILE),
            f"--osm-path={osm}", "--output=map.mbtiles", "--tmpdir=work",
            f"--threads={args.threads}", "--minzoom=0", "--maxzoom=14", "--download=false",
        ], cwd=temp, check=True)
        source = Path(temp) / "map.mbtiles"
        with closing(sqlite3.connect(source)) as db:
            if db.execute("PRAGMA quick_check").fetchone() != ("ok",):
                raise RuntimeError("MBTiles failed SQLite verification")
            metadata = dict(db.execute("SELECT name,value FROM metadata"))
            if metadata.get("format") != "pbf" or not db.execute("SELECT 1 FROM tiles LIMIT 1").fetchone():
                raise RuntimeError("Expected nonempty vector MBTiles")
            print(f"OSM snapshot: {metadata.get('planetiler:osm:osmosisreplicationtime', 'unknown')}")
        source.rename(output)
    print(output)


if __name__ == "__main__":
    main()
