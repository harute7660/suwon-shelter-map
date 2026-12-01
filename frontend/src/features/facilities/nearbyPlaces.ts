import type { Facility, Point, Shelter } from '../../shared/types';
import { distanceMeters } from '../../shared/geo';
import { earthRadius } from '@turf/helpers';

export type NearbyPlace = {
  id: string; name: string; address: string; location: Point;
  kind: 'shelter' | 'water'; waterUsage?: Facility['water_usage'];
  distanceM: number; rank: number;
};

export function nearbyPlaces(shelters: Shelter[], facilities: Facility[], origin: Point | null,
  radius: number, showShelters: boolean, showWater: boolean) {
  const counts = { shelter: 0, water: 0 };
  if (!origin) return { total: 0, counts, items: [] as NearbyPlace[] };
  type Candidate = { item: Shelter | Facility; id: string; kind: NearbyPlace['kind']; distanceM: number };
  const nearest: Candidate[] = [];
  // Latitude separation is a lower bound on spherical distance. Use Turf's
  // radius and a small rounding margin; the exact distance still decides inclusion.
  const latitudeDelta = radius / earthRadius * 180 / Math.PI + 1e-9;
  // Haversine rounding grows near antipodes, so leave global radii unbounded.
  const canBoundLatitude = Math.abs(origin.latitude) <= 90 && latitudeDelta < 90;
  const compare = (a: Candidate, b: Candidate) => a.distanceM - b.distanceM || a.id.localeCompare(b.id);
  const consider = (item: Shelter | Facility, kind: NearbyPlace['kind']) => {
    if (canBoundLatitude && Math.abs(item.location.latitude) <= 90
      && Math.abs(origin.latitude - item.location.latitude) > latitudeDelta) return;
    const distanceM = distanceMeters(origin, item.location);
    if (!(distanceM <= radius)) return;
    counts[kind] += 1;
    const candidate = { item, id: `${kind}:${item.id}`, kind, distanceM };
    if (nearest.length === 50 && compare(candidate, nearest[49]) >= 0) return;
    // Keep only the first 50, inserting after equal keys to retain stable ties.
    let low = 0;
    let high = nearest.length;
    while (low < high) {
      const mid = (low + high) >>> 1;
      if (compare(candidate, nearest[mid]) < 0) high = mid;
      else low = mid + 1;
    }
    nearest.splice(low, 0, candidate);
    if (nearest.length > 50) nearest.pop();
  };
  if (showShelters) for (const shelter of shelters) consider(shelter, 'shelter');
  if (showWater) for (const facility of facilities) if (facility.kind === 'water') consider(facility, 'water');
  return { total: counts.shelter + counts.water, counts, items: nearest.map(({ item, id, kind, distanceM }, i) => ({
    ...item,
    ...(kind === 'water' ? { address: item.address || '주소 미제공', waterUsage: (item as Facility).water_usage } : {}),
    id, kind, distanceM, rank: i + 1,
  })) };
}
