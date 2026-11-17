import { expect, it, vi } from 'vitest';
import type { Map } from 'maplibre-gl';
import type { RegionFeature, RegionMapState } from '../features/distribution/types';
import { filterDistricts } from '../features/distribution/distribution';
import { regionPalette } from '../features/distribution/palette';
import { addRegionLayers, fitRegion, regionRenderData, updateRegionLayers } from './regionLayers';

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

it.each([false, true])('keeps a 70%% region equally colored and tall through province/search/dong filters (night=%s)', night => {
  const target = feature('41111', 100, 10), low = feature('41461', 100, 50), high = feature('11110', 100, 60);
  target.properties.name = '수원시 장안구';
  low.properties.name = '용인시 수지구';
  high.properties.province = '서울특별시';
  high.bbox = [126, 37.5, 128, 38];
  for (const [item, nearby] of [[target, 70], [low, 10], [high, 90]] as const) {
    item.properties.water_access = { nearby_shelters: nearby, total_shelters: 100 };
  }
  const regions = [target, low, high];
  const input = { ...state(regions), night, metric: 'water_access' as const };
  const original = regionRenderData(input).areas.features[0].properties!;
  expect(original.height).toBe(700);
  for (const features of [filterDistricts(regions, '경기도', ''), filterDistricts(regions, '경기도', '수원'), [target]]) {
    const filtered = regionRenderData({ ...input, selectedCode: target.properties.code, collection: { type: 'FeatureCollection', features } });
    expect(filtered.areas.features[0].properties).toEqual(original);
  }
  const dong = feature('41111560', 10, .5);
  dong.bbox = [127, 37, 127.01, 37.01];
  dong.properties.water_access = { nearby_shelters: 7, total_shelters: 10 };
  const local = regionRenderData({ ...state([dong]), night, metric: 'water_access' }).areas.features[0].properties!;
  expect([local.value, local.color, local.height]).toEqual([original.value, original.color, original.height]);
});

it.each([false, true])('renders measured 0%% separately from absent shelter/coverage data (night=%s)', night => {
  const zero = feature('41111', 10, 1), noShelters = feature('41113', 0, 1), missing = feature('41115', 10, 1);
  zero.properties.water_access = { nearby_shelters: 0, total_shelters: 10 };
  noShelters.properties.water_access = { nearby_shelters: 0, total_shelters: 0 };
  const rendered = regionRenderData({ ...state([zero, noShelters, missing]), metric: 'water_access', night });
  expect(rendered.areas.features.map(f => [f.properties!.value, f.properties!.color, f.properties!.height]))
    .toEqual([[0, regionPalette(night).low, 0], [null, regionPalette(night).empty, 0], [null, regionPalette(night).empty, 0]]);
  expect(rendered.labels.features.map(f => f.properties!.label))
    .toEqual(['41111\n0%', '41113\n등록 대피소 없음', '41115\n집계 없음']);
});

it('preserves relative count heights when the compared collection changes', () => {
  const high = feature('41111', 20, 10), low = feature('41113', 10, 1);
  const full = regionRenderData(state([high, low]));
  const single = regionRenderData(state([low]));
  const fullLow = full.areas.features[1].properties!;
  expect(fullLow.height).toBeCloseTo(full.areas.features[0].properties!.height / 2);
  expect(single.areas.features[0].properties!.height).toBeCloseTo(fullLow.height * 2);
  expect(single.areas.features[0].properties!.color).not.toBe(fullLow.color);
});

it('retains translucent fills, contrasting boundaries, and existing day/night layer styling', () => {
  const layers = new globalThis.Map<string, { paint: Record<string, unknown> }>();
  const sources = new globalThis.Map(['administrative-regions', 'administrative-region-labels'].map(id => [id, { setData: vi.fn() }]));
  const map = { addSource: vi.fn(), addLayer: (layer: { id: string; paint: Record<string, unknown> }) => layers.set(layer.id, layer),
    getSource: (id: string) => sources.get(id), getLayer: () => true,
    setLayoutProperty: vi.fn(), setPaintProperty: vi.fn(), setFilter: vi.fn() } as unknown as Map;
  addRegionLayers(map);
  expect(layers.get('region-area')!.paint['fill-opacity']).toBe(.32);
  expect(layers.get('region-columns')!.paint['fill-extrusion-opacity']).toBe(.55);
  expect(layers.get('region-boundary-casing')!.paint).toEqual({ 'line-color': '#24394f', 'line-opacity': .75, 'line-width': 3.8 });
  expect(layers.get('region-boundaries')!.paint).toEqual({ 'line-color': '#ffffff', 'line-opacity': 1, 'line-width': 2 });
  const input = { ...state([feature('41111', 10, 1)]), metric: 'water_access' as const };
  for (const night of [false, true]) {
    updateRegionLayers(map, { ...input, night });
    const palette = regionPalette(night);
    expect(map.setPaintProperty).toHaveBeenCalledWith('region-area', 'fill-opacity', .06);
    expect(map.setPaintProperty).toHaveBeenCalledWith('region-boundaries', 'line-color', palette.boundary);
    expect(map.setPaintProperty).toHaveBeenCalledWith('region-selection', 'line-color', palette.selection);
    expect(map.setPaintProperty).toHaveBeenCalledWith('region-labels', 'text-color', palette.label);
    expect(map.setPaintProperty).toHaveBeenCalledWith('region-labels', 'text-halo-color', palette.halo);
  }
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
