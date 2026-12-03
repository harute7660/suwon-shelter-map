import { expect, it, vi } from 'vitest';
import type { Map } from 'maplibre-gl';
import { createSunlightTheme } from './sunlightTheme';
import { getSunlight } from '../features/sunlight/solar';
import { BUILDING_ROOF, BUILDING_WALL, ROLE_ROOF, ROLE_WALL, dayBuildings, nightBuildings } from './buildingStyle';
import { BUILDING_SHADOW } from './buildingShadows';

it('restores original paint expressions and keeps custom route/marker layers across night/day changes', () => {
  const roadColor = ['case', ['==', ['get', 'class'], 'primary'], '#fff', '#ccc'];
  const original = new globalThis.Map<string, unknown>([
    ['background:background-color', '#fafafa'], ['road:line-color', roadColor],
    ['label:text-color', '#222'],
  ]);
  const map = {
    getStyle: () => ({ layers: [
      { id: 'background', type: 'background' },
      { id: 'road', type: 'line', 'source-layer': 'transportation' },
      { id: 'label', type: 'symbol', layout: { 'text-field': '{name}' } },
    ] }),
    getLight: () => ({ anchor: 'viewport' }),
    getPaintProperty: (id: string, property: string) => original.get(`${id}:${property}`),
    getLayer: () => true,
    setPaintProperty: vi.fn(), setLight: vi.fn(),
  };
  const apply = createSunlightTheme(map as unknown as Map);
  const point = { longitude: 127.03, latitude: 37.3 };
  apply(getSunlight(point, new Date('2026-11-13T22:00:00+09:00')));
  expect(map.setPaintProperty).toHaveBeenCalledWith(BUILDING_WALL, 'fill-extrusion-color', nightBuildings.wall);
  expect(map.setPaintProperty).toHaveBeenCalledWith(BUILDING_ROOF, 'fill-extrusion-color', nightBuildings.roof);
  expect(map.setPaintProperty).toHaveBeenCalledWith(ROLE_ROOF, 'fill-extrusion-color', nightBuildings.roleRoof);
  expect(map.setPaintProperty).toHaveBeenCalledWith(ROLE_WALL, 'fill-extrusion-color', nightBuildings.roleWall);
  expect(map.setPaintProperty).toHaveBeenCalledWith(BUILDING_SHADOW, 'fill-layer-opacity', .07);
  expect(map.setPaintProperty).toHaveBeenCalledWith('background', 'background-color', '#18232d');
  expect(map.setPaintProperty).toHaveBeenCalledWith('resource-clusters', 'circle-stroke-color', '#f3cf70');
  expect(map.setPaintProperty).toHaveBeenCalledWith('range-outline', 'line-color', '#f3cf70');
  expect(map.setPaintProperty).toHaveBeenCalledWith('range-outline', 'line-opacity', .95);
  expect(map.setPaintProperty).toHaveBeenCalledWith('range-outline', 'line-width', 2);
  expect(map.setPaintProperty).toHaveBeenCalledWith('range-outline', 'line-dasharray', [3, 3]);
  expect(map.setPaintProperty).toHaveBeenCalledWith('range-casing', 'line-opacity', 0);
  const count = map.setPaintProperty.mock.calls.length;
  apply(getSunlight(point, new Date('2026-11-13T22:01:00+09:00')));
  expect(map.setPaintProperty).toHaveBeenCalledTimes(count);
  apply(getSunlight(point, new Date('2026-11-14T09:00:00+09:00')));
  expect(map.setPaintProperty).toHaveBeenCalledWith('road', 'line-color', roadColor);
  expect(map.setPaintProperty).toHaveBeenCalledWith('label', 'text-halo-color', undefined);
  expect(map.setPaintProperty).toHaveBeenCalledWith('shelter-cluster-disc', 'circle-stroke-color', '#355563');
  expect(map.setPaintProperty).toHaveBeenCalledWith('range-outline', 'line-color', '#17191b');
  expect(map.setPaintProperty).toHaveBeenCalledWith('range-outline', 'line-opacity', 1);
  expect(map.setPaintProperty).toHaveBeenCalledWith('range-outline', 'line-width', 2.5);
  expect(map.setPaintProperty).toHaveBeenCalledWith('range-outline', 'line-dasharray', undefined);
  expect(map.setPaintProperty).toHaveBeenCalledWith('range-casing', 'line-opacity', .9);
  expect(map.setPaintProperty.mock.calls.every(([id]) => ['background', 'road', 'label', BUILDING_WALL, BUILDING_ROOF, ROLE_WALL, ROLE_ROOF, BUILDING_SHADOW, 'shelter-cluster-disc', 'resource-clusters', 'range-outline', 'range-casing'].includes(id))).toBe(true);
  expect(map.setLight.mock.lastCall?.[0]).toMatchObject({ anchor: 'map', intensity: .45 });
  apply(null);
  expect(map.setLight.mock.lastCall?.[0]).toEqual({ anchor: 'viewport' });
});

it('keeps regional columns lit through solar updates and restores the latest solar light on exit', () => {
  const map = {
    getStyle: () => ({ layers: [{ id: 'background', type: 'background' }] }),
    getLight: () => ({ anchor: 'viewport' }),
    getPaintProperty: () => '#fafafa',
    getLayer: () => true,
    setPaintProperty: vi.fn(), setLight: vi.fn(),
  };
  const apply = createSunlightTheme(map as unknown as Map);
  const point = { longitude: 127.03, latitude: 37.3 };
  const night = getSunlight(point, new Date('2026-11-13T22:00:00+09:00'));
  const nextNight = getSunlight(point, new Date('2026-11-13T22:01:00+09:00'));
  const day = getSunlight(point, new Date('2026-11-14T12:00:00+09:00'));

  apply(night, true);
  const regionalLight = map.setLight.mock.lastCall?.[0];
  expect(regionalLight).toMatchObject({ anchor: 'viewport', color: '#ffffff' });
  expect(map.setPaintProperty).toHaveBeenCalledWith('background', 'background-color', '#18232d');

  apply(nextNight, true);
  expect(map.setLight.mock.lastCall?.[0]).toEqual(regionalLight);
  apply(day, true);
  expect(map.setLight.mock.lastCall?.[0]).toEqual(regionalLight);
  expect(map.setPaintProperty).toHaveBeenCalledWith(BUILDING_WALL, 'fill-extrusion-color', dayBuildings.wall);
  expect(map.setPaintProperty).toHaveBeenCalledWith(BUILDING_ROOF, 'fill-extrusion-color', dayBuildings.roof);
  expect(map.setPaintProperty).toHaveBeenCalledWith(BUILDING_SHADOW, 'fill-layer-opacity', .21);

  apply(day, false);
  expect(map.setLight.mock.lastCall?.[0]).toEqual({
    anchor: 'map', position: [1.5, day.azimuth, Math.max(0, Math.min(90, 90 - day.altitude))],
    color: '#ffffff', intensity: .45,
  });
  apply(day, false, true);
  expect(map.setLight.mock.lastCall?.[0]).toEqual({
    anchor: 'map', position: [1.5, day.azimuth, Math.max(0, Math.min(90, 90 - day.altitude))],
    color: '#fff3e1', intensity: .38,
  });
});

it('restores the original map light when leaving regions without a selected location', () => {
  const originalLight = { anchor: 'map', position: [1.5, 180, 80], color: '#ffeecc', intensity: .4 };
  const map = {
    getStyle: () => ({ layers: [] }),
    getLight: () => originalLight,
    getLayer: () => false,
    setLight: vi.fn(),
  };
  const apply = createSunlightTheme(map as unknown as Map);
  apply(null, true);
  expect(map.setLight.mock.lastCall?.[0]).toMatchObject({ anchor: 'viewport', color: '#ffffff' });
  apply(null, false);
  expect(map.setLight.mock.lastCall?.[0]).toEqual(originalLight);
});
