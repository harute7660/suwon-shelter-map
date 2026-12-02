import { expect, it, vi } from 'vitest';
import type { GeoJSONSource, Map } from 'maplibre-gl';
import type { FeatureCollection } from 'geojson';
import { setFacilitySourceData } from './facilitySourceData';

const empty: FeatureCollection = { type: 'FeatureCollection', features: [] };
const one: FeatureCollection = { type: 'FeatureCollection', features: [
  { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [127, 37] } },
] };

it('refreshes stale tiles after the latest worker update and in-flight tiles both finish', async () => {
  let finishFirst!: () => void, finishLast!: () => void;
  const first = new Promise<void>(resolve => { finishFirst = resolve; });
  const last = new Promise<void>(resolve => { finishLast = resolve; });
  const source = { id: 'shelters', setData: vi.fn().mockReturnValueOnce(first).mockReturnValueOnce(last) };
  const once = vi.fn(), refreshTiles = vi.fn();
  const map = { getSource: () => source, loaded: () => false, once, refreshTiles } as unknown as Map;
  setFacilitySourceData(map, source as unknown as GeoJSONSource, one);
  setFacilitySourceData(map, source as unknown as GeoJSONSource, empty);
  finishFirst();
  await first;
  expect(once).not.toHaveBeenCalled();
  finishLast();
  await last;
  expect(refreshTiles).not.toHaveBeenCalled();
  expect(once).toHaveBeenCalledExactlyOnceWith('idle', expect.any(Function));
  once.mock.calls[0][1]();
  expect(refreshTiles).toHaveBeenCalledExactlyOnceWith('shelters');
});

it('skips tile refresh for settled maps and for sources replaced during a style reload', async () => {
  const source = { id: 'nearby-resources', setData: vi.fn(() => Promise.resolve()) };
  let loaded = true, live: typeof source | undefined = source;
  const refreshTiles = vi.fn(), once = vi.fn();
  const map = { getSource: () => live, loaded: () => loaded, isMoving: () => false, once, refreshTiles } as unknown as Map;
  setFacilitySourceData(map, source as unknown as GeoJSONSource, one);
  await source.setData.mock.results[0].value;
  expect(once).not.toHaveBeenCalled();
  expect(refreshTiles).not.toHaveBeenCalled();
  loaded = false;
  setFacilitySourceData(map, source as unknown as GeoJSONSource, empty);
  await source.setData.mock.results[1].value;
  live = undefined;
  once.mock.calls[0][1]();
  expect(refreshTiles).not.toHaveBeenCalled();
});

it('coalesces consecutive writes sharing a MapLibre worker flush during a camera move', async () => {
  const applied = Promise.resolve();
  const source = { id: 'nearby-resources', setData: vi.fn(() => applied) };
  const once = vi.fn(), refreshTiles = vi.fn();
  const map = { getSource: () => source, loaded: () => true, isMoving: () => true, once, refreshTiles } as unknown as Map;
  setFacilitySourceData(map, source as unknown as GeoJSONSource, one);
  setFacilitySourceData(map, source as unknown as GeoJSONSource, empty);
  await applied;
  expect(once).toHaveBeenCalledExactlyOnceWith('idle', expect.any(Function));
  once.mock.calls[0][1]();
  expect(refreshTiles).toHaveBeenCalledExactlyOnceWith('nearby-resources');
});

it('reports a failed current update and leaves later settled writes on the fast path', async () => {
  let loaded = false;
  const error = new Error('geometry upload failed');
  const source = { id: 'shelters', setData: vi.fn().mockRejectedValueOnce(error).mockResolvedValue(undefined) };
  const fire = vi.fn(), once = vi.fn(), refreshTiles = vi.fn();
  const map = { getSource: () => source, loaded: () => loaded, isMoving: () => false, fire, once, refreshTiles } as unknown as Map;
  setFacilitySourceData(map, source as unknown as GeoJSONSource, one);
  await Promise.resolve();
  expect(fire).toHaveBeenCalledExactlyOnceWith('error', { error, sourceId: 'shelters' });
  loaded = true;
  setFacilitySourceData(map, source as unknown as GeoJSONSource, empty);
  await Promise.resolve();
  expect(once).not.toHaveBeenCalled();
  expect(refreshTiles).not.toHaveBeenCalled();
});
