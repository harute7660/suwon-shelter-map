import { expect, it, vi } from 'vitest';
import type { Map } from 'maplibre-gl';
import type { NearbyPlace } from '../features/facilities/nearbyPlaces';
import { createNearbyMapDataUpdater } from './nearbyMapData';

it('writes only the changed source for selection/radius updates and skips equivalent origin objects', () => {
  const shelters = { setData: vi.fn().mockResolvedValue(undefined) }, range = { setData: vi.fn().mockResolvedValue(undefined) };
  const map = { loaded: () => true, isMoving: () => false, getSource: (id: string) => id === 'shelters' ? shelters : range } as unknown as Map;
  const update = createNearbyMapDataUpdater(map);
  const props = { shelters: [{ id: 'shelter:a', kind: 'shelter', rank: 1, location: { longitude: 127, latitude: 37 } }] as NearbyPlace[],
    selectedId: null as string | null, origin: { longitude: 127, latitude: 37 }, radiusM: 500, picking: false };
  update(props);
  update({ ...props });
  update({ ...props, origin: { ...props.origin } });
  update({ ...props, selectedId: 'shelter:a' });
  update({ ...props, selectedId: 'shelter:a', radiusM: 1000 });
  update({ ...props, selectedId: 'shelter:a', radiusM: 1000 });
  // Before: both sources were written for each update (12 writes). Now: 4 writes.
  expect(shelters.setData).toHaveBeenCalledTimes(2);
  expect(range.setData).toHaveBeenCalledTimes(2);
  expect(shelters.setData.mock.lastCall?.[0].features[0].properties.selected).toBe(true);
  const ring = range.setData.mock.lastCall?.[0].features[0].geometry.coordinates[0];
  expect(ring).toHaveLength(65);
  expect(ring[0]).toEqual([127, 37 + 1000 / 111320]);
});

it('writes unchanged data to replacement sources after a style retry and restores the search range after picking', () => {
  let sources: Record<string, { setData: ReturnType<typeof vi.fn> }> = {};
  const map = { loaded: () => true, isMoving: () => false, getSource: (id: string) => sources[id] } as unknown as Map;
  const update = createNearbyMapDataUpdater(map);
  const props = { shelters: [], selectedId: null, origin: { longitude: 127, latitude: 37 }, radiusM: 500, picking: false };
  update(props); // Effects may run before the style adds these sources.
  sources = { shelters: { setData: vi.fn().mockResolvedValue(undefined) }, 'search-range': { setData: vi.fn().mockResolvedValue(undefined) } };
  update(props);
  update({ ...props, picking: true });
  expect(sources['search-range'].setData.mock.lastCall?.[0].features).toEqual([]);
  update(props);
  expect(sources['search-range'].setData.mock.lastCall?.[0].features).toHaveLength(1);
  sources = { shelters: { setData: vi.fn().mockResolvedValue(undefined) }, 'search-range': { setData: vi.fn().mockResolvedValue(undefined) } };
  update(props);
  expect(sources.shelters.setData).toHaveBeenCalledTimes(1);
  expect(sources['search-range'].setData).toHaveBeenCalledTimes(1);
});
