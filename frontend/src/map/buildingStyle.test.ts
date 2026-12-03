import type { Map as LibreMap } from 'maplibre-gl';
import { expect, it } from 'vitest';
import { BUILDING_ROOF, BUILDING_WALL, ROLE_ROOF, ROLE_WALL, addBuildingLayers, setBuildingRolesReady, setBuildingVisibility } from './buildingStyle';

it('shows exactly one mesh at a time during tile loading, 2D/3D switches and style reloads', () => {
  const sources = new Map<string, object>([['openmaptiles', {}]]);
  const layers = new Map<string, string>([['building-3d', 'visible']]);
  const map = {
    getSource: (id: string) => sources.get(id),
    addSource: (id: string) => sources.set(id, {}),
    getLayer: (id: string) => layers.has(id),
    addLayer: (layer: { id: string; layout: { visibility: string } }) => layers.set(layer.id, layer.layout.visibility),
    getLayoutProperty: (id: string) => layers.get(id),
    setLayoutProperty: (id: string, _property: string, visibility: string) => layers.set(id, visibility),
  } as unknown as LibreMap;
  const visible = () => ['building-3d', BUILDING_WALL, BUILDING_ROOF, ROLE_WALL, ROLE_ROOF].filter(id => layers.get(id) === 'visible');
  addBuildingLayers(map, 'visible');
  expect(visible()).toEqual([BUILDING_WALL, BUILDING_ROOF]);
  setBuildingRolesReady(map, true);
  expect(visible()).toEqual([ROLE_WALL, ROLE_ROOF]);
  setBuildingVisibility(map, 'none');
  expect(visible()).toEqual(['building-3d']);
  setBuildingVisibility(map, 'visible');
  expect(visible()).toEqual([ROLE_WALL, ROLE_ROOF]);
  setBuildingRolesReady(map, false);
  expect(visible()).toEqual([BUILDING_WALL, BUILDING_ROOF]);
  setBuildingRolesReady(map, true);
  layers.clear();
  layers.set('building-3d', 'none');
  addBuildingLayers(map, 'visible');
  expect(visible()).toEqual([BUILDING_WALL, BUILDING_ROOF]);
  setBuildingVisibility(map, 'none');
  expect(visible()).toEqual([]);
});
