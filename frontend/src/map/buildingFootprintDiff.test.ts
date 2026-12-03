import type { Feature, FeatureCollection, Polygon } from 'geojson';
import { expect, it } from 'vitest';
import { diffBuildingFootprints, emptyBuildingFootprints } from './buildingFootprintDiff';

function building(x: number, role: string, height = 8): Feature<Polygon> {
  const rings = [[[x, 0], [x + 1, 0], [x, 1], [x, 0]]];
  return {
    type: 'Feature', id: [height, 0, JSON.stringify(rings)].join('/'),
    properties: { role, render_height: height, render_min_height: 0 },
    geometry: { type: 'Polygon', coordinates: rings },
  };
}
function viewport(...features: Feature<Polygon>[]): FeatureCollection<Polygon> {
  return { type: 'FeatureCollection', features };
}

it('keeps worker IDs numeric and skips uploading identical footprints returned in a different tile order', () => {
  const houses = building(1, 'residential');
  const station = building(4, 'transit');
  const first = diffBuildingFootprints(emptyBuildingFootprints(), viewport(houses, station));
  expect(first.diff?.add?.map(feature => feature.id)).toEqual([1, 2]);
  expect(typeof houses.id).toBe('string');
  const zoomed = diffBuildingFootprints(first.snapshot, viewport(station, houses));
  expect(zoomed.diff).toBeNull();
  expect(zoomed.snapshot).toBe(first.snapshot);
});

it('changes only the role property when later tile evidence classifies an existing building', () => {
  const before = diffBuildingFootprints(emptyBuildingFootprints(), viewport(building(1, 'unknown')));
  const after = diffBuildingFootprints(before.snapshot, viewport(building(1, 'civic')));
  expect(after.diff).toEqual({ update: [{ id: 1, addOrUpdateProperties: [{ key: 'role', value: 'civic' }] }] });
  expect(diffBuildingFootprints(after.snapshot, viewport(building(1, 'civic'))).diff).toBeNull();
  expect([...before.snapshot.byKey.values()]).toEqual([{ id: 1, role: 'unknown' }]);
});

it('evicts footprints outside the refreshed view and does not reuse their worker IDs', () => {
  const home = building(1, 'residential');
  const station = building(4, 'transit');
  const first = diffBuildingFootprints(emptyBuildingFootprints(), viewport(home, station));
  const industrial = building(9, 'industrial');
  const next = diffBuildingFootprints(first.snapshot, viewport(station, industrial));
  expect(next.diff).toEqual({ add: [{ ...industrial, id: 3 }], remove: [1] });
  expect(next.snapshot.byKey.size).toBe(2);
  const cleared = diffBuildingFootprints(next.snapshot, viewport());
  expect(cleared.diff).toEqual({ remove: [2, 3] });
  expect(cleared.snapshot.byKey.size).toBe(0);
  expect(diffBuildingFootprints(cleared.snapshot, viewport(home)).diff?.add?.[0].id).toBe(4);
});
