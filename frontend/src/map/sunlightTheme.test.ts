import { expect, it, vi } from 'vitest';
import type { Map } from 'maplibre-gl';
import { createSunlightTheme } from './sunlightTheme';
import { getSunlight } from '../features/sunlight/solar';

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
  expect(map.setPaintProperty).toHaveBeenCalledWith('background', 'background-color', '#18232d');
  const count = map.setPaintProperty.mock.calls.length;
  apply(getSunlight(point, new Date('2026-11-13T22:01:00+09:00')));
  expect(map.setPaintProperty).toHaveBeenCalledTimes(count);
  apply(getSunlight(point, new Date('2026-11-14T12:00:00+09:00')));
  expect(map.setPaintProperty).toHaveBeenCalledWith('road', 'line-color', roadColor);
  expect(map.setPaintProperty).toHaveBeenCalledWith('label', 'text-halo-color', undefined);
  expect(map.setPaintProperty.mock.calls.every(([id]) => ['background', 'road', 'label', 'buildings-3d'].includes(id))).toBe(true);
  expect(map.setLight.mock.lastCall?.[0]).toMatchObject({ anchor: 'map', intensity: .45 });
  apply(null);
  expect(map.setLight.mock.lastCall?.[0]).toEqual({ anchor: 'viewport' });
});
