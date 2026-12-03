"""Build the optional local OSM building-use index from a Geofabrik Korea .osm.pbf.

Requires pyosmium (pip package osmium) and shapely. Run with the input .pbf
and an empty output directory; publish the directory as /data/building-use/.
"""
import argparse
from collections import Counter, defaultdict
import hashlib
import json
from math import floor
from pathlib import Path
import struct

import osmium
from shapely import from_wkb


ROLES = ('residential', 'civic', 'transit', 'commercial', 'industrial', 'education')
BUILDINGS = {
    'residential': {'residential', 'apartments', 'house', 'detached', 'semidetached_house',
                    'terrace', 'bungalow', 'dormitory'},
    'civic': {'civic', 'government', 'fire_station', 'police', 'townhall'},
    'transit': {'train_station', 'transportation', 'station'},
    'commercial': {'commercial', 'office', 'retail', 'supermarket', 'hotel'},
    'industrial': {'industrial', 'factory', 'warehouse', 'manufacture'},
    'education': {'school', 'university', 'college', 'kindergarten'},
}
AMENITIES = {
    'fire_station': 'civic', 'police': 'civic', 'townhall': 'civic', 'courthouse': 'civic',
    'bus_station': 'transit', 'ferry_terminal': 'transit',
    'school': 'education', 'university': 'education', 'college': 'education', 'kindergarten': 'education',
}
BY_BUILDING = {code: role for role, codes in BUILDINGS.items() for code in codes}


def role_for(tags):
    building = tags.get('building') or tags.get('building:part')
    if not building or building in {'no', 'construction', 'ruins'} or tags.get('location') == 'underground':
        return None
    if tags.get('railway') == 'station' or tags.get('public_transport') == 'station':
        return 'transit'
    if role := AMENITIES.get(tags.get('amenity')):
        return role
    return BY_BUILDING.get(tags.get('building:use') or building)


def build(source, output):
    if output.exists() and any(output.iterdir()):
        raise ValueError('Choose an empty output directory.')
    output.mkdir(parents=True, exist_ok=True)
    processor = osmium.FileProcessor(str(source)).with_locations().with_areas()
    areas = processor.with_filter(osmium.filter.EntityFilter(osmium.osm.AREA)).with_filter(
        osmium.filter.KeyFilter('building', 'building:part'))
    factory = osmium.geom.WKBFactory()
    cells = defaultdict(set)
    counts = Counter()
    for area in areas:
        role = role_for(area.tags)
        if not role:
            continue
        try:
            geometry = from_wkb(bytes.fromhex(factory.create_multipolygon(area)))
        except (RuntimeError, ValueError):
            continue
        for polygon in geometry.geoms:
            # A courtyard, or the empty space in a concave footprint, must never
            # receive the tag. Store an interior point of each individual shell.
            point = polygon.representative_point()
            if point.is_empty:
                continue
            lon, lat = point.x, point.y
            cell_x, cell_y = floor(lon * 4), floor(lat * 4)
            x = min(65535, floor((lon * 4 - cell_x) * 65536))
            y = min(65535, floor((lat * 4 - cell_y) * 65536))
            cells[(cell_x, cell_y)].add((x, y, ROLES.index(role)))
    for (cell_x, cell_y), rows in sorted(cells.items()):
        with (output / f'{cell_x}_{cell_y}.bin').open('wb') as out:
            for x, y, role_index in sorted(rows):
                out.write(struct.pack('<HHB', x, y, role_index))
                counts[ROLES[role_index]] += 1
    header = processor.header
    with source.open('rb') as raw:
        digest = hashlib.file_digest(raw, 'sha256').hexdigest()
    manifest = {
        'version': 1, 'roles': ROLES, 'cells': [f'{x}_{y}' for x, y in sorted(cells)],
        'counts': counts, 'timestamp': header.get('osmosis_replication_timestamp'),
        'source_sha256': digest,
        'source': 'https://download.geofabrik.de/asia/south-korea.html',
        'attribution': '© OpenStreetMap contributors', 'license': 'https://opendatacommons.org/licenses/odbl/1-0/',
    }
    (output / 'index.json').write_text(json.dumps(manifest, separators=(',', ':')) + '\n', encoding='utf-8')
    print(f'{sum(counts.values()):,} tagged footprints in {len(cells)} cells', dict(counts))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    build(args.source, args.output)
