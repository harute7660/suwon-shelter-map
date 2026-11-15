import { expect, it, vi } from 'vitest';
import type { Map } from 'maplibre-gl';
import type { RegionFeature, RegionMapState } from '../features/distribution/types';
import { regionRenderData, updateRegionLayers } from './regionLayers';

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
  const counts = regionRenderData(input);
  expect(counts.areas.features[0].properties!.height).toBeGreaterThan(counts.areas.features[1].properties!.height);
  const density = regionRenderData({ ...input, metric: 'density' });
  expect(density.areas.features[0].properties!.height).toBeLessThan(density.areas.features[1].properties!.height);
  expect(density.labels.features[0].properties!.label).toBe('41111\n2곳/km²');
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
