import { expect, it } from 'vitest';
import { campus, mapWidth, viewport } from './offline';
import type { StreetData } from './offline';
import { indexRoads, visibleRoads } from './visibleRoads';

it('retains crossing roads and edge strokes while dropping fully offscreen paths', () => {
  const view = viewport(campus.point, 500);
  function road(name: string, x1: number, x2: number): StreetData['ways'][number] {
    return { name, class: 'major', points: [view.position(x1, 100), view.position(x2, 150)] };
  }
  const crossing = road('both vertices outside', -20, mapWidth + 20);
  const offscreen = road('outside', -20, -15);
  const edge = road('stroke reaches frame', -1, -1);
  const inside = road('inside', 45, 90);
  const index = indexRoads([crossing, offscreen, edge, inside]);

  expect(visibleRoads(index, view)).toEqual([crossing, edge, inside]);
  expect(visibleRoads(index, viewport(campus.point, 5000))).toEqual([crossing, offscreen, edge, inside]);
});
