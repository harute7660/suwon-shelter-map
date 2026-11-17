import { expect, it } from 'vitest';
import { MercatorCoordinate } from 'maplibre-gl';
import { regionAltitudeMaxZoom } from './regionCamera';

it('keeps the 2.49km Daegu Jung-gu roof within a conservative pixel budget without changing its height', () => {
  const height = 34 / 41 * 3000, latitude = 35.879496;
  const zoom = regionAltitudeMaxZoom(height, latitude, 754, 544, 4);
  const units = MercatorCoordinate.fromLngLat([0, latitude]).meterInMercatorCoordinateUnits();
  expect(zoom).toBeLessThan(12);
  expect(height * units * 512 * 2 ** zoom).toBeCloseTo(754 * .18);
});

it('gives taller columns and short mobile viewports a smaller zoom ceiling', () => {
  const desktop = regionAltitudeMaxZoom(2500, 37, 754, 544, 4);
  expect(regionAltitudeMaxZoom(3000, 37, 754, 544, 4)).toBeLessThan(desktop);
  expect(regionAltitudeMaxZoom(2500, 37, 754, 180, 4)).toBeLessThan(desktop);
});

it('keeps normal ground fitting for zero height and respects the map minimum zoom', () => {
  expect(regionAltitudeMaxZoom(0, 37, 754, 544, 4)).toBe(13.5);
  expect(regionAltitudeMaxZoom(1, 37, 754, 544, 4)).toBe(13.5);
  expect(regionAltitudeMaxZoom(1e9, 37, 100, 10, 4)).toBe(4);
});
