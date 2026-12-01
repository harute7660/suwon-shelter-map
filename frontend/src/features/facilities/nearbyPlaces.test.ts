import { describe, expect, it } from 'vitest';
import { nearbyPlaces } from './nearbyPlaces';
import { distanceMeters } from '../../shared/geo';
import type { Facility, Point, Shelter } from '../../shared/types';

// The original exhaustive calculation is the oracle for the shortlist and bounds.
function exhaustive(shelters: Shelter[], facilities: Facility[], origin: Point, radius: number) {
  const candidates = [
    ...shelters.map(s => ({ ...s, id: `shelter:${s.id}`, kind: 'shelter' as const })),
    ...facilities.filter(f => f.kind === 'water').map(f => ({ ...f,
      id: `water:${f.id}`, kind: 'water' as const, address: f.address || '주소 미제공', waterUsage: f.water_usage })),
  ].map(item => ({ ...item, distanceM: distanceMeters(origin, item.location) }))
    .filter(item => item.distanceM <= radius)
    .sort((a, b) => a.distanceM - b.distanceM || a.id.localeCompare(b.id));
  const counts = {
    shelter: candidates.filter(item => item.kind === 'shelter').length,
    water: candidates.filter(item => item.kind === 'water').length,
  };
  return { total: candidates.length, counts, items: candidates.slice(0, 50).map((item, i) => ({ ...item, rank: i + 1 })) };
}

describe('facility categories', () => {
  const location = { longitude: 127, latitude: 37 };
  const shelters = [{ id: 'same', name: 'test shelter', address: 'test', location }];
  const facilities = [{ id: 'same', name: 'test water', address: '', water_usage: 'unknown' as const, kind: 'water' as const, location }];
  it('filters each category independently and namespaces identifiers', () => {
    expect(nearbyPlaces(shelters, facilities, location, 500, true, true).items.map(i => i.id)).toEqual(['shelter:same', 'water:same']);
    expect(nearbyPlaces(shelters, facilities, location, 500, false, true).items.map(i => i.kind)).toEqual(['water']);
    expect(nearbyPlaces(shelters, facilities, location, 500, false, true).counts).toEqual({ shelter: 0, water: 1 });
    expect(nearbyPlaces(shelters, facilities, location, 500, true, false).items.map(i => i.kind)).toEqual(['shelter']);
    expect(nearbyPlaces(shelters, facilities, location, 500, false, false).total).toBe(0);
  });
  it('does not show facilities before location selection or outside the radius', () => {
    expect(nearbyPlaces(shelters, facilities, null, 500, true, true).total).toBe(0);
    expect(nearbyPlaces(shelters, facilities, { longitude: 128, latitude: 38 }, 500, true, true).total).toBe(0);
  });
  it('includes the exact radius boundary, including north and south latitude bounds', () => {
    for (const direction of [-1, 1]) {
      const boundary = { longitude: location.longitude, latitude: location.latitude + direction * 0.01 };
      const radius = distanceMeters(location, boundary);
      const points = [
        { ...shelters[0], id: 'boundary', location: boundary },
        { ...shelters[0], id: 'inside', location: { ...boundary, latitude: boundary.latitude - direction * 1e-8 } },
        { ...shelters[0], id: 'outside', location: { ...boundary, latitude: boundary.latitude + direction * 1e-8 } },
      ];
      const result = nearbyPlaces(points, [], location, radius, true, false);
      expect(result.items.map(item => item.id)).toEqual(['shelter:inside', 'shelter:boundary']);
      expect(result).toEqual(exhaustive(points, [], location, radius));
    }
    expect(nearbyPlaces(shelters, facilities, location, 0, true, true).total).toBe(2);
  });
  it('counts every match while retaining only the closest 50 with stable identifier ties', () => {
    const manyShelters: Shelter[] = Array.from({ length: 125 }, (_, i) => ({
      ...shelters[0], id: String(124 - i), registered_capacity: i,
      location: { longitude: 127, latitude: 37 + (i % 5) * 0.001 },
    }));
    const manyFacilities: Facility[] = Array.from({ length: 95 }, (_, i) => ({
      ...facilities[0], id: String(94 - i), kind: i % 7 === 0 ? 'emergency_medical' : 'water',
      water_usage: i % 3 === 0 ? 'drinking' : i % 3 === 1 ? 'domestic' : 'unknown',
      phone: `phone-${i}`, location: { longitude: 127, latitude: 37 + (i % 5) * 0.001 },
    }));
    // Identical keys must retain source order even across the 50-item cutoff.
    manyShelters.push(...Array.from({ length: 60 }, (_, i) => ({
      ...shelters[0], id: 'duplicate', name: `duplicate-${i}`,
    })));
    const result = nearbyPlaces(manyShelters, manyFacilities, location, 1000, true, true);
    expect(result).toEqual(exhaustive(manyShelters, manyFacilities, location, 1000));
    expect(result.total).toBe(266);
    expect(result.counts).toEqual({ shelter: 185, water: 81 });
    expect(result.items).toHaveLength(50);
    expect(result.items.map(item => item.rank)).toEqual(Array.from({ length: 50 }, (_, i) => i + 1));
  });
  it('keeps the exact radius boundary near antipodes despite haversine rounding', () => {
    const origin = { longitude: 0, latitude: -89.9999 };
    const point = { ...shelters[0], location: { longitude: 0, latitude: 89.9999 } };
    const radius = distanceMeters(origin, point.location);
    expect(nearbyPlaces([point], [], origin, radius, true, false))
      .toEqual(exhaustive([point], [], origin, radius));
    expect(nearbyPlaces([point], [], origin, radius, true, false).total).toBe(1);
  });
  it('preserves source records, metadata, water usage, and address fallback', () => {
    const originalShelters = [{ ...shelters[0], registered_capacity: 15 }];
    const originalFacilities = [{ ...facilities[0], water_usage: 'domestic' as const, phone: '123' }];
    const before = structuredClone({ shelters: originalShelters, facilities: originalFacilities });
    for (const item of [...originalShelters, ...originalFacilities]) {
      Object.freeze(item.location);
      Object.freeze(item);
    }
    Object.freeze(originalShelters);
    Object.freeze(originalFacilities);
    const result = nearbyPlaces(originalShelters, originalFacilities, location, 500, true, true);
    expect(result).toEqual(exhaustive(originalShelters, originalFacilities, location, 500));
    expect(result.items[1]).toMatchObject({ address: '주소 미제공', waterUsage: 'domestic', phone: '123' });
    expect({ shelters: originalShelters, facilities: originalFacilities }).toEqual(before);
    expect(result.items[0]).not.toBe(originalShelters[0]);
  });
  it.each([
    { longitude: 127.0286, latitude: 37.2636 },
    { longitude: 179.999, latitude: 0 },
    { longitude: -179.999, latitude: 0 },
    { longitude: 40, latitude: 89.999 },
    { longitude: -40, latitude: -89.999 },
  ])('matches exhaustive distances across local and global radii from %j', origin => {
    const points = Array.from({ length: 250 }, (_, i) => ({
      ...shelters[0], id: String(i),
      location: { longitude: (i * 137.508) % 360 - 180, latitude: (i * 53.321) % 180 - 90 },
    }));
    points.push(...[
      origin,
      { longitude: -origin.longitude, latitude: origin.latitude },
      { longitude: origin.longitude, latitude: origin.latitude > 0 ? origin.latitude - 0.001 : origin.latitude + 0.001 },
    ].map((point, i) => ({ ...shelters[0], id: `close-${i}`, location: point })));
    for (const radius of [-1, 0, 1, 500, 3000, 10000, 500000, Infinity, NaN]) {
      expect(nearbyPlaces(points, facilities, origin, radius, true, true))
        .toEqual(exhaustive(points, facilities, origin, radius));
    }
  });
});
