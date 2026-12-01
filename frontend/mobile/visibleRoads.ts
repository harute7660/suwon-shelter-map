import { mapHeight, mapWidth, overlaps } from './offline';
import type { Bounds, StreetData, viewport } from './offline';

type Road = StreetData['ways'][number];
type IndexedRoad = { bounds: Bounds; road: Road };

export function indexRoads(ways: Road[]): IndexedRoad[] {
  return ways.map(road => {
    const bounds: Bounds = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [x, y] of road.points) {
      bounds[0] = Math.min(bounds[0], x);
      bounds[1] = Math.min(bounds[1], y);
      bounds[2] = Math.max(bounds[2], x);
      bounds[3] = Math.max(bounds[3], y);
    }
    return { bounds, road };
  });
}

export function visibleRoads(index: IndexedRoad[], view: ReturnType<typeof viewport>): Road[] {
  // The 3.2-unit road casing can reach 6.4 units at a miter join near the frame.
  const margin = 7;
  const [west, south] = view.position(-margin, mapHeight + margin);
  const [east, north] = view.position(mapWidth + margin, -margin);
  const frame: Bounds = [west, south, east, north];
  return index.filter(entry => overlaps(entry.bounds, frame)).map(entry => entry.road);
}
