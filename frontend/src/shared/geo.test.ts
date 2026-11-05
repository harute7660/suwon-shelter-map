import { describe, expect, it } from 'vitest';
import { distanceMeters } from './geo';
import { selectCandidates } from '../features/routes/selectCandidates';
import { selectNearbyIncidents } from '../features/incidents/selectNearbyIncidents';
import { selectNearbyFacilities } from '../features/facilities/selectNearbyFacilities';
import type { Shelter, WalkingRoute } from './types';

// Synthetic coordinates exist only in tests, never in the app or database.
const origin = { longitude: 127, latitude: 37 };
describe('geographic selection rules', () => {
  it('uses longitude/latitude in the right order and meters as units', () => {
    expect(distanceMeters(origin, { longitude: 127, latitude: 37.001 })).toBeCloseTo(111.195, 1);
  });
  it('selects at most three closest candidates without mutating source data', () => {
    const rows: Shelter[] = [4, 3, 2, 1].map(i => ({ id: String(i), name: 'TEST', address: 'TEST', location: { longitude: 127, latitude: 37 + i * 0.001 } }));
    expect(selectCandidates(origin, rows).map(s => s.id)).toEqual(['1', '2', '3']);
    expect(rows[0].id).toBe('4');
  });
  it('matches a point near the middle of a path, not just near its endpoints', () => {
    const routes: WalkingRoute[] = [{ shelter_id: 'test', duration_s: 1, distance_m: 1, path: [origin, { longitude: 127, latitude: 37.02 }] }];
    const incidents = [{ id: 'near', title: 'TEST', kind: 'control' as const, location: { longitude: 127.0001, latitude: 37.01 } }, { id: 'far', title: 'TEST', kind: 'control' as const, location: { longitude: 128, latitude: 37.01 } }];
    expect(selectNearbyIncidents(incidents, routes).map(i => i.id)).toEqual(['near']);
    expect(selectNearbyIncidents(incidents, [])).toEqual([]);
  });
  it('sorts facilities by direct distance without claiming walking times', () => {
    const result = selectNearbyFacilities(origin, [{ id: 'b', name: 'TEST', address: '', water_usage: 'unknown' as const, kind: 'water', location: { longitude: 127, latitude: 37.01 } }, { id: 'a', name: 'TEST', address: '', water_usage: 'unknown' as const, kind: 'emergency_medical', location: origin }]);
    expect(result[0].id).toBe('a');
    expect(result[0].straightDistanceM).toBe(0);
  });
});
