import { expect, it } from 'vitest';
import { decodeUseCell } from './buildingUsePoints';

it('decodes little-endian OSM interior points, excluding outside bounds and unrecognised roles', () => {
  const bytes = new Uint8Array([0, 0, 0, 0, 0, 0, 128, 0, 64, 1, 0, 128, 0, 64, 99]);
  const points = decodeUseCell(bytes.buffer, 508, 148, ['industrial', 'residential'], {
    west: 127.1, east: 127.2, south: 37.05, north: 37.07,
  });
  expect(points).toHaveLength(1);
  expect(points[0].role).toBe('residential');
  expect(points[0].longitude).toBeCloseTo(127.125, 5);
  expect(points[0].latitude).toBeCloseTo(37.0625, 5);
});

it('includes all records on both longitude edges and handles empty windows at either end', () => {
  const bytes = new Uint8Array([
    1, 0, 0, 0, 0,
    2, 0, 1, 0, 0, 2, 0, 2, 0, 0,
    3, 0, 1, 0, 0, 3, 0, 2, 0, 0,
    4, 0, 0, 0, 0,
  ]);
  const lon = (x: number) => (508 + (x + .5) / 65536) / 4;
  const read = (west: number, east: number, buffer: ArrayBuffer = bytes.buffer) =>
    decodeUseCell(buffer, 508, 148, ['transit'], { west, east, south: 37, north: 37.25 });
  expect(read(lon(2), lon(3)).map(point => point.longitude)).toEqual([lon(2), lon(2), lon(3), lon(3)]);
  expect(read(lon(2), lon(2))).toHaveLength(2);
  expect(read(lon(0), lon(0))).toEqual([]);
  expect(read(lon(5), lon(6))).toEqual([]);
  expect(read(lon(1), lon(4), new ArrayBuffer(0))).toEqual([]);
});
