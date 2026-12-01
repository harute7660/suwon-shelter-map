import { asset, cellFiles, KINDS, nearby, overlaps, radiusBounds, viewport } from './offline';
import type { Bounds, Coordinates, Kind, Manifest, Row, Shape, StreetData } from './offline';

const civilKinds: Kind[] = ['shelter', 'water'];
const placeKinds = (Object.keys(KINDS) as Kind[]).filter(kind => !civilKinds.includes(kind));
const campusBounds: Bounds = [127.023, 37.291, 127.051, 37.311];

// A viewport owns these promises. Moving to another area or retrying creates a fresh query.
function once<T>(read: () => Promise<T>) {
  let result: Promise<T> | undefined;
  return () => result ??= read();
}

export function createNeighborhood(manifest: Manifest, point: Coordinates, radius: number, read = asset) {
  const mapBounds = viewport(point, radius).bounds;
  const searchBounds = radiusBounds(point, radius);

  function facilities(kinds: Kind[]) {
    return once(async () => {
      const files = cellFiles(manifest.cells, searchBounds, kinds);
      const shards = await Promise.all(files.map(file => read<Row[]>(file)));
      return nearby(shards.flat(), point, radius, kinds);
    });
  }

  const civil = facilities(civilKinds);
  const places = facilities(placeKinds);
  const both = once(async () => {
    const [a, b] = await Promise.all([civil(), places()]);
    return a.concat(b).sort((x, y) => x.distance - y.distance || x.row[0].localeCompare(y.row[0]));
  });
  return {
    async map() {
      const districts = manifest.districts.filter(d => overlaps(d.bounds, mapBounds));
      const [areas, streets] = await Promise.all([
        Promise.all(districts.map(d => read<Shape[]>('areas/' + d.code + '.json'))),
        overlaps(mapBounds, campusBounds) ? read<StreetData>('campus-streets.json') : null,
      ]);
      return { shapes: areas.flat(), streets };
    },
    facilitiesFor(kinds: Kind[]) {
      const showCivil = kinds.some(kind => civilKinds.includes(kind));
      const showPlaces = kinds.some(kind => placeKinds.includes(kind));
      if (showCivil && showPlaces) return both;
      if (showCivil) return civil;
      return showPlaces ? places : null;
    },
  };
}
