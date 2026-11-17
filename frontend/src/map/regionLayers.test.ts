import { expect, it, vi } from 'vitest';
import type { Map } from 'maplibre-gl';
import type { RegionFeature, RegionMapState } from '../features/distribution/types';
import { fitRegion, regionRenderData, updateRegionLayers } from './regionLayers';

function feature(code: string, count: number | null, area: number): RegionFeature {
  return { type: 'Feature', bbox: [127, 37, 127.1, 37.1],
    geometry: { type: 'Polygon', coordinates: [[[127, 37], [127.1, 37], [127.1, 37.1], [127, 37.1], [127, 37]]] },
    properties: { code, name: code, parent_code: '41', parent_name: '경기도', province: '경기도', area_km2: area,
      center: [127.05, 37.05], counts: { shelter: count, water: 0, fuel: 0, convenience: 0, supermarket: 0, pharmacy: 0, hospital: 0 } } };
}
function state(features: RegionFeature[]): RegionMapState {
  return { collection: { type: 'FeatureCollection', features }, category: 'shelter', metric: 'count', selectedCode: null,
    threeD: true, onSelect: vi.fn(), onToggle3D: vi.fn() };
}
it('column heights reflect the selected metric, not polygon area or selection; unknown counts stay unknown', () => {
  const input = state([feature('41111', 20, 10), feature('41113', 10, 1), feature('41115', 0, 1), feature('41117', null, 2)]);
  input.collection!.features[0].properties.water_access = { nearby_shelters: 5, total_shelters: 20 };
  input.collection!.features[1].properties.water_access = { nearby_shelters: 8, total_shelters: 10 };
  input.collection!.features[2].properties.water_access = { nearby_shelters: 0, total_shelters: 0 };
  const counts = regionRenderData(input);
  expect(counts.areas.features[0].properties!.height).toBeGreaterThan(counts.areas.features[1].properties!.height);
  const coverage = regionRenderData({ ...input, metric: 'water_access' });
  expect(coverage.areas.features[0].properties!.height).toBeLessThan(coverage.areas.features[1].properties!.height);
  expect(coverage.labels.features[0].properties!.label).toBe('41111\n25%');
  expect(coverage.labels.features[2].properties!.label).toContain('등록 대피소 없음');
  expect(coverage.labels.features[3].properties!.label).toContain('집계 없음');
  expect(counts.areas.features[2].properties!.height).toBe(0);
  expect(counts.labels.features[3].properties!.label).toContain('집계 없음');
  expect(regionRenderData({ ...input, selectedCode: '41113' })).toEqual(counts);
  const night = regionRenderData({ ...input, night: true });
  expect(night.labels).toEqual(counts.labels);
  expect(night.areas.features.map(f => [f.geometry, f.properties!.height, f.properties!.value]))
    .toEqual(counts.areas.features.map(f => [f.geometry, f.properties!.height, f.properties!.value]));
  expect(night.areas.features[0].properties!.color).not.toBe(counts.areas.features[0].properties!.color);
  expect(input.collection!.features[0].properties.counts.shelter).toBe(20);
});

it('fits a selected region rather than all surrounding regions when examining its shelters', () => {
  const target = feature('41111560', 10, 1);
  const other = { ...feature('41111570', 10, 1), bbox: [128, 38, 128.1, 38.1] as [number, number, number, number] };
  const fitBounds = vi.fn();
  const map = { getContainer: () => ({ clientWidth: 1200, clientHeight: 800, closest: () => null }), fitBounds } as unknown as Map;
  const input = { ...state([target, other]), threeD: false };
  fitRegion(map, input);
  expect(fitBounds.mock.lastCall?.[0]).toEqual([[127, 37], [128.1, 38.1]]);
  fitRegion(map, { ...input, focusRegion: target, waterDetail: true });
  expect(fitBounds.mock.lastCall?.[0]).toEqual([[127, 37], [127.1, 37.1]]);
  expect(fitBounds.mock.lastCall?.[1].pitch).toBe(0);
});

it('leaving distribution restores existing facility/route layers and clears region shapes', () => {
  const layout = new globalThis.Map<string, string>();
  const sources = new globalThis.Map(['administrative-regions', 'administrative-region-labels'].map(id => [id, { setData: vi.fn() }]));
  const map = { getSource: (id: string) => sources.get(id), getLayer: () => true,
    setLayoutProperty: (id: string, _property: string, value: string) => layout.set(id, value),
    setPaintProperty: vi.fn(), setFilter: vi.fn() } as unknown as Map;
  updateRegionLayers(map, state([feature('41111', 20, 10)]));
  expect(layout.get('shelter-pins')).toBe('none');
  expect(layout.get('walking-route-lines')).toBe('none');
  expect(layout.get('region-columns')).toBe('visible');
  updateRegionLayers(map, null);
  expect(layout.get('shelter-pins')).toBe('visible');
  expect(layout.get('resource-points')).toBe('visible');
  expect(layout.get('walking-route-lines')).toBe('visible');
  expect(layout.get('region-columns')).toBe('none');
  expect(sources.get('administrative-regions')!.setData.mock.lastCall?.[0].features).toEqual([]);
});

it('selection and 3D changes update their layers without resending polygon GeoJSON', () => {
  let sources = new globalThis.Map(['administrative-regions', 'administrative-region-labels'].map(id => [id, { setData: vi.fn() }]));
  const map = { getSource: (id: string) => sources.get(id), getLayer: () => true,
    setLayoutProperty: vi.fn(), setPaintProperty: vi.fn(), setFilter: vi.fn() } as unknown as Map;
  const initial = state([feature('41111', 20, 10), feature('41113', 10, 1)]);
  updateRegionLayers(map, initial);
  const selected = { ...initial, selectedCode: '41113' };
  updateRegionLayers(map, selected);
  updateRegionLayers(map, { ...selected, threeD: false });
  updateRegionLayers(map, { ...selected, threeD: false, onSelect: vi.fn() });
  for (const source of sources.values()) expect(source.setData).toHaveBeenCalledTimes(1);
  expect(map.setFilter).toHaveBeenLastCalledWith('region-selection', ['==', ['get', 'code'], '41113']);
  expect(map.setPaintProperty).toHaveBeenCalledWith('region-area', 'fill-opacity', .32);
  // A new style uses new source objects and must receive data even with identical state.
  sources = new globalThis.Map(['administrative-regions', 'administrative-region-labels'].map(id => [id, { setData: vi.fn() }]));
  updateRegionLayers(map, { ...selected, threeD: false });
  for (const source of sources.values()) expect(source.setData).toHaveBeenCalledTimes(1);
});

it('still regenerates region values/colors for metric, category, collection, and day/night changes', () => {
  const source = { setData: vi.fn() }, labels = { setData: vi.fn() };
  const map = { getSource: (id: string) => id === 'administrative-regions' ? source : labels, getLayer: () => true,
    setLayoutProperty: vi.fn(), setPaintProperty: vi.fn(), setFilter: vi.fn() } as unknown as Map;
  const initial = state([feature('41111', 20, 10)]);
  const changes: RegionMapState[] = [initial, { ...initial, metric: 'water_access' },
    { ...initial, category: 'water' }, { ...initial, collection: { type: 'FeatureCollection', features: [] } },
    { ...initial, night: true }];
  for (const change of changes) {
    updateRegionLayers(map, change);
    expect(source.setData.mock.lastCall?.[0]).toEqual(regionRenderData(change).areas);
    expect(labels.setData.mock.lastCall?.[0]).toEqual(regionRenderData(change).labels);
  }
  expect(source.setData).toHaveBeenCalledTimes(changes.length);
});
