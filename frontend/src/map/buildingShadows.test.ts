import { EventEmitter } from 'node:events';
import type { Polygon } from 'geojson';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { expect, it, vi } from 'vitest';
import { groundShadow, watchBuildingShadows } from './buildingShadows';

const ring = [[127, 37], [127.005, 37], [127.005, 37.005], [127, 37.005], [127, 37]];
const courtyard = [[127.001, 37.001], [127.003, 37.001], [127.003, 37.003], [127.001, 37.003], [127.001, 37.001]];
const footprint: Polygon = { type: 'Polygon', coordinates: [ring] };

it.each([
  [0, 0, -1], [90, -1, 0], [180, 0, 1], [270, 1, 0],
])('casts shadows away from a light at %i° measured clockwise from true north', (azimuth, east, north) => {
  const [lon, lat] = groundShadow(footprint, 50, azimuth)!.geometry.coordinates[0][0][0];
  expect((lon - 127) * 111320 * Math.cos(37 * Math.PI / 180)).toBeCloseTo(east * 35, 5);
  expect((lat - 37) * 111320).toBeCloseTo(north * 35, 5);
});

it('caps long shadows at 74 metres and skips missing or negligible heights', () => {
  const south = groundShadow(footprint, 500, 0)!.geometry.coordinates[0][0][0][1];
  expect((37 - south) * 111320).toBeCloseTo(74, 6);
  for (const height of [NaN, Infinity, -1, 0, 1]) expect(groundShadow(footprint, height, 0)).toBeNull();
});

it('preserves the courtyard and sweeps the correct side of both rings for either winding', () => {
  for (const outer of [ring, [...ring].reverse()]) {
    for (const inner of [courtyard, [...courtyard].reverse()]) {
      const shadow = groundShadow({ type: 'Polygon', coordinates: [outer, inner] }, 40, 0)!;
      const [roof, ...walls] = shadow.geometry.coordinates;
      expect(roof.map(boundary => boundary.length)).toEqual([5, 5]);
      // With light from the north, the south exterior wall casts onto the street,
      // while the north interior wall casts into the courtyard.
      const wallEdges = walls.map(([wall]) => [wall[0][1], wall[1][1]]);
      expect(wallEdges).toEqual(expect.arrayContaining([[37, 37], [37.003, 37.003]]));
      expect(wallEdges).toHaveLength(2);
    }
  }
});

function shadowMap() {
  const source = { setData: vi.fn() };
  const map = Object.assign(new EventEmitter(), {
    getSource: vi.fn(() => source),
    getLayer: () => ({}),
    getZoom: vi.fn(() => 16),
    getLight: () => ({ position: [1.5, 255, 56] }),
    getLayoutProperty: vi.fn(() => 'visible'),
    getCanvas: () => ({ clientWidth: 800, clientHeight: 600 }),
    queryRenderedFeatures: vi.fn(() => [{ geometry: footprint, properties: { render_height: 50 } }]),
  });
  const stop = watchBuildingShadows(map as unknown as MapLibreMap);
  return { map, source, stop };
}

it('retains the last shadow during gestures and refreshes once after camera and tile changes settle', () => {
  const { map, source, stop } = shadowMap();
  map.emit('idle');
  expect(source.setData).toHaveBeenCalledTimes(1);
  map.emit('sourcedata', { sourceId: 'building-shadow-geometry', sourceDataType: 'content' });
  map.emit('idle');
  expect(map.queryRenderedFeatures).toHaveBeenCalledTimes(1);
  for (const event of ['movestart', 'move', 'rotate', 'zoom']) map.emit(event);
  map.emit('sourcedata', { sourceId: 'openmaptiles', sourceDataType: 'content' });
  map.emit('moveend');
  expect(map.queryRenderedFeatures).toHaveBeenCalledTimes(1);
  map.emit('idle');
  expect(source.setData).toHaveBeenCalledTimes(2);
  // Individual vector tile reloads include a tile coordinate, without a content subtype.
  map.emit('sourcedata', { sourceId: 'openmaptiles', coord: { canonical: { z: 16, x: 55510, y: 24991 } } });
  map.emit('idle');
  expect(source.setData).toHaveBeenCalledTimes(3);
  stop();
  map.emit('moveend');
  map.emit('idle');
  expect(map.queryRenderedFeatures).toHaveBeenCalledTimes(3);
});

it('avoids hidden or zoomed-out queries and repopulates the new source after a style reload', () => {
  const { map, source, stop } = shadowMap();
  map.getLayoutProperty.mockReturnValue('none');
  map.emit('idle');
  map.getLayoutProperty.mockReturnValue('visible');
  map.getZoom.mockReturnValue(14);
  map.emit('idle');
  expect(map.queryRenderedFeatures).not.toHaveBeenCalled();
  map.getZoom.mockReturnValue(16);
  map.emit('idle');
  expect(source.setData).toHaveBeenCalledTimes(1);
  const replacement = { setData: vi.fn() };
  map.getSource.mockReturnValue(replacement);
  map.emit('idle');
  expect(replacement.setData).toHaveBeenCalledTimes(1);
  expect(replacement.setData.mock.calls[0][0].features).toHaveLength(1);
  stop();
});
