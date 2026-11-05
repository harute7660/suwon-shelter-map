import { describe, expect, it } from 'vitest';
import { nearbyTileIds, selectNearbyPois } from './nearbyPois';
import type { MapPoi } from './poi';
const origin = { longitude: 127.0358, latitude: 37.3005 };
const shop: MapPoi = { name: 'CU', kind: '편의점', category: 'convenience', location: origin };
describe('fixed-detail nearby facility loading', () => {
  it('bounds tile requests even at the largest supported radius', () => {
    for (const latitude of [30, 37.3, 44]) {
      const ids = nearbyTileIds({ longitude: 127, latitude }, 5000);
      expect(ids.length).toBeGreaterThan(0); expect(ids.length).toBeLessThanOrEqual(80);
      expect(new Set(ids.map(p => p.join('/'))).size).toBe(ids.length);
    }
    expect(() => nearbyTileIds(origin, 5001)).toThrow();
    expect(() => nearbyTileIds({ ...origin, latitude: NaN }, 2000)).toThrow();
  });
  it('deduplicates tile boundaries, removes out-of-radius POIs, and preserves distinct categories', () => {
    const far = { ...shop, location: { ...origin, latitude: 38 } };
    const fuel: MapPoi = { ...shop, kind: '주유소', category: 'fuel' };
    expect(selectNearbyPois([shop, { ...shop }, far, fuel], origin, 2000)).toEqual([shop, fuel]);
  });
});
