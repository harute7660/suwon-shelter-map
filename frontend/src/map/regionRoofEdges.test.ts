import { expect, it } from 'vitest';
import type { Feature, FeatureCollection, MultiPolygon, Polygon, Position } from 'geojson';
import { regionRoofEdges } from './regionRoofEdges';

const square = (lng = 127, lat = 37): Position[] => [
  [lng, lat], [lng + .01, lat], [lng + .01, lat + .01], [lng, lat + .01], [lng, lat],
];
function area(height: unknown = 2200, rings = [square()]): Feature<Polygon> {
  return { type: 'Feature', properties: { code: '41111', height },
    geometry: { type: 'Polygon', coordinates: rings } };
}
const collection = (...features: Feature[]): FeatureCollection => ({ type: 'FeatureCollection', features });

it('places closed roof strips symmetrically around their endpoints and retains height/code', () => {
  const source = area();
  const original = structuredClone(source);
  const result = regionRoofEdges(collection(source));
  expect(result.features).toHaveLength(1);
  expect(result.features[0].properties).toEqual({ code: '41111', height: 2200 });
  const strips = result.features[0].geometry.coordinates;
  expect(strips).toHaveLength(4);
  const ring = strips[0][0];
  expect(ring).toHaveLength(5);
  expect(ring[0]).toEqual(ring[4]);
  expect((ring[0][0] + ring[3][0]) / 2).toBeCloseTo(127, 10);
  expect((ring[0][1] + ring[3][1]) / 2).toBeCloseTo(37, 10);
  expect((ring[1][0] + ring[2][0]) / 2).toBeCloseTo(127.01, 10);
  expect((ring[1][1] + ring[2][1]) / 2).toBeCloseTo(37, 10);
  expect((ring[3][1] - ring[0][1]) * 111_320).toBeCloseTo(55, 6);
  const vertical = strips[1][0];
  const metersPerLongitudeDegree = 111_320 * Math.cos(37.005 * Math.PI / 180);
  expect(Math.abs(vertical[3][0] - vertical[0][0]) * metersPerLongitudeDegree).toBeCloseTo(55, 6);
  expect(source).toEqual(original);
});

it.each([[1, 8], [2200, 55], [10_000, 160]])('limits ribbon width for height %s to %s meters', (height, width) => {
  const ring = regionRoofEdges(collection(area(height))).features[0].geometry.coordinates[0][0];
  expect(Math.abs(ring[3][1] - ring[0][1]) * 111_320).toBeCloseTo(width, 6);
});

it('outlines holes and each MultiPolygon island without filling their interiors', () => {
  const outer = square(), hole = square(127.002, 37.002).map(([x, y]) => [127.002 + (x - 127.002) / 5, 37.002 + (y - 37.002) / 5]);
  const islands: Feature<MultiPolygon> = { type: 'Feature', properties: { code: 'islands', height: 900 },
    geometry: { type: 'MultiPolygon', coordinates: [[outer, hole], [square(128, 38)]] } };
  const result = regionRoofEdges(collection(islands));
  expect(result.features).toHaveLength(1);
  expect(result.features[0].geometry.coordinates).toHaveLength(12);
  expect(result.features[0].geometry.coordinates.every(strip => strip.length === 1 && strip[0].length === 5)).toBe(true);
  const holeStart = result.features[0].geometry.coordinates[4][0];
  expect((holeStart[0][0] + holeStart[3][0]) / 2).toBeCloseTo(hole[0][0], 10);
  expect((holeStart[0][1] + holeStart[3][1]) / 2).toBeCloseTo(hole[0][1], 10);
  expect(result.features[0].geometry.coordinates[8][0][0][0]).toBeCloseTo(128, 5);
});

it('closes open rings and skips repeated or invalid segment endpoints without connecting across them', () => {
  const open = square().slice(0, -1);
  expect(regionRoofEdges(collection(area(1000, [open])))).toEqual(regionRoofEdges(collection(area(1000))));
  const broken = [open[0], open[0], open[1], [NaN, 37], open[2], open[3]];
  const strips = regionRoofEdges(collection(area(1000, [broken]))).features[0].geometry.coordinates;
  expect(strips).toHaveLength(3);
  expect(strips.flat(3).every(Number.isFinite)).toBe(true);
});

it('omits zero/invalid heights, non-polygons, and geometry without drawable segments', () => {
  const point: Feature = { type: 'Feature', properties: { height: 1000 }, geometry: { type: 'Point', coordinates: [127, 37] } };
  const result = regionRoofEdges(collection(
    ...[0, -1, NaN, Infinity, null, '1000'].map(height => area(height)),
    { ...area(), properties: { code: 'missing-height' } },
    point, area(1000, [[]]), area(1000, [[[127, 37], [127, 37], [127, 37]]]),
    area(1000, [[[Infinity, 37], [127, NaN], [127, 91]]]),
  ));
  expect(result.features).toEqual([]);
});
