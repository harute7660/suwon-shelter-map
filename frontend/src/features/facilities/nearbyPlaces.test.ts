import { describe, expect, it } from 'vitest';
import { nearbyPlaces } from './nearbyPlaces';

describe('facility categories', () => {
  const location = { longitude: 127, latitude: 37 };
  const shelters = [{ id: 'same', name: 'test shelter', address: 'test', location }];
  const facilities = [{ id: 'same', name: 'test water', address: '', water_usage: 'unknown' as const, kind: 'water' as const, location }];
  it('filters each category independently and namespaces identifiers', () => {
    expect(nearbyPlaces(shelters, facilities, location, 500, true, true).items.map(i => i.id)).toEqual(['shelter:same', 'water:same']);
    expect(nearbyPlaces(shelters, facilities, location, 500, false, true).items.map(i => i.kind)).toEqual(['water']);
    expect(nearbyPlaces(shelters, facilities, location, 500, true, false).items.map(i => i.kind)).toEqual(['shelter']);
    expect(nearbyPlaces(shelters, facilities, location, 500, false, false).total).toBe(0);
  });
  it('does not show facilities before location selection or outside the radius', () => {
    expect(nearbyPlaces(shelters, facilities, null, 500, true, true).total).toBe(0);
    expect(nearbyPlaces(shelters, facilities, { longitude: 128, latitude: 38 }, 500, true, true).total).toBe(0);
  });
});
