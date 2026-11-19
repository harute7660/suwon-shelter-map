import { expect, it } from 'vitest';
import { waterPairBounds, waterPairPadding } from './waterPairGeometry';
import type { WaterShelterFeature } from '../features/distribution/types';

it('frames the actual linked water outside the district, including identical positions and legacy bundles', () => {
  const feature = { geometry: { coordinates: [127.04, 37.3] }, properties: { nearest_water_coordinates: [127.03, 37.31] } } as WaterShelterFeature;
  expect(waterPairBounds(feature)).toEqual([[127.03, 37.3], [127.04, 37.31]]);
  feature.properties.nearest_water_coordinates = [127.04, 37.3];
  expect(waterPairBounds(feature)).toEqual([[127.04, 37.3], [127.04, 37.3]]);
  delete feature.properties.nearest_water_coordinates;
  expect(waterPairBounds(feature)).toEqual([[127.04, 37.3], [127.04, 37.3]]);
});
it('reserves the controls and card while retaining drawable space on desktop and small screens', () => {
  for (const [width, height, controls, results, card] of [[1384, 610, 320, 610, 420], [684, 610, 280, 540, 410], [390, 750, 285, 680, 545]]) {
    const padding = waterPairPadding(width, height, controls, results, card);
    expect(height - padding.bottom).toBeLessThan(card);
    expect(height - padding.bottom - padding.top).toBeGreaterThanOrEqual(80);
    expect(width - padding.left - padding.right).toBeGreaterThanOrEqual(160);
  }
  const landscape = waterPairPadding(684, 610, 296, 540, 410, 352);
  expect(landscape.left - 75).toBeGreaterThan(352);
  expect(landscape.top).toBeLessThan(296);
  const phone = waterPairPadding(390, 760, 296, 680, 570, 378);
  expect(phone.top - 80).toBeGreaterThan(296);
});
