import { expect, it, vi } from 'vitest';
import type { Map } from 'maplibre-gl';
import type { RegionMapState, WaterShelterCollection } from '../features/distribution/types';
import { selectedWaterShelter, updateWaterRegionLayers, waterShelterRenderData, WATER_REGION_HIT_LAYERS } from './waterRegionLayers';

function bundle(count: number): WaterShelterCollection {
  return { type: 'FeatureCollection', meta: { schema_version: 1, radius_m: 500, distance_method: 'haversine',
    district_code: '41111', total_shelters: count + 10, nearby_shelters: count },
  features: Array.from({ length: count }, (_, i) => ({ type: 'Feature',
    geometry: { type: 'Point', coordinates: [127.01 + i * .0001, 37.3] },
    properties: { id: `shelter-${i}`, name: `대피소 ${i}`, address: '경기도 수원시', dong_code: '41111560', district_code: '41111',
      nearest_water_id: 'water-1', nearest_water_name: '급수시설', nearest_water_address: '경기도 수원시', water_distance_m: 100 + i },
  })) };
}
function state(waterShelters: WaterShelterCollection | null): RegionMapState {
  return { collection: null, category: 'shelter', metric: 'water_access', selectedCode: '41111', threeD: false,
    onSelect: vi.fn(), onToggle3D: vi.fn(), waterShelters };
}

it('renders every qualifying shelter from the selected region, including selections beyond the nearby-list limit', () => {
  const input = state(bundle(75));
  input.selectedWaterShelterId = 'shelter-74';
  const rendered = waterShelterRenderData(input);
  expect(rendered.features).toHaveLength(75);
  expect(rendered.features.filter(feature => feature.properties.selected).map(feature => feature.properties.id)).toEqual(['shelter-74']);
  expect(rendered.features[74].geometry).toEqual(input.waterShelters!.features[74].geometry);
  expect(input.waterShelters!.features[74].properties).not.toHaveProperty('selected');
  expect(selectedWaterShelter(input)?.properties.id).toBe('shelter-74');
});

it('does not show stale selections after changing regions or leaving the ratio metric', () => {
  const input = { ...state(bundle(3)), selectedWaterShelterId: 'shelter-2' };
  expect(selectedWaterShelter({ ...input, waterShelters: bundle(1) })).toBeUndefined();
  expect(selectedWaterShelter({ ...input, waterShelters: null })).toBeUndefined();
  expect(selectedWaterShelter({ ...input, metric: 'count' })).toBeUndefined();
  expect(waterShelterRenderData({ ...input, metric: 'count' }).features).toEqual([]);
  expect(waterShelterRenderData(null).features).toEqual([]);
});

it('clears old points when the new region has no matches and hides the overlay on mode exit', () => {
  const source = { setData: vi.fn().mockResolvedValue(undefined) }, layout = new globalThis.Map<string, string>();
  const map = { loaded: () => true, isMoving: () => false, getSource: () => source,
    setLayoutProperty: (id: string, _property: string, value: string) => layout.set(id, value) } as unknown as Map;
  updateWaterRegionLayers(map, state(bundle(3)));
  expect(source.setData.mock.lastCall?.[0].features).toHaveLength(3);
  expect(WATER_REGION_HIT_LAYERS.every(id => layout.get(id) === 'visible')).toBe(true);
  updateWaterRegionLayers(map, state(bundle(0)));
  expect(source.setData.mock.lastCall?.[0].features).toEqual([]);
  updateWaterRegionLayers(map, null);
  expect(source.setData.mock.lastCall?.[0].features).toEqual([]);
  expect(WATER_REGION_HIT_LAYERS.every(id => layout.get(id) === 'none')).toBe(true);
});

it('skips unrelated region changes but retains water selection, metric switches, and style recovery', () => {
  let source = { setData: vi.fn().mockResolvedValue(undefined) };
  const map = { loaded: () => true, isMoving: () => false, getSource: () => source, setLayoutProperty: vi.fn() } as unknown as Map;
  const initial = state(bundle(75));
  updateWaterRegionLayers(map, initial);
  updateWaterRegionLayers(map, { ...initial, night: true });
  updateWaterRegionLayers(map, { ...initial, selectedCode: '41113', threeD: true });
  expect(source.setData).toHaveBeenCalledTimes(1);
  const selected = { ...initial, selectedWaterShelterId: 'shelter-74' };
  updateWaterRegionLayers(map, selected);
  expect(source.setData).toHaveBeenCalledTimes(2);
  expect(source.setData.mock.lastCall?.[0].features[74].properties.selected).toBe(true);
  updateWaterRegionLayers(map, { ...selected, metric: 'count' });
  expect(source.setData.mock.lastCall?.[0].features).toEqual([]);
  updateWaterRegionLayers(map, selected);
  expect(source.setData.mock.lastCall?.[0].features).toHaveLength(75);
  source = { setData: vi.fn().mockResolvedValue(undefined) };
  updateWaterRegionLayers(map, selected);
  expect(source.setData).toHaveBeenCalledTimes(1);
});
