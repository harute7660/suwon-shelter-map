import type { Facility, Point, Shelter } from '../../shared/types';
import { distanceMeters } from '../../shared/geo';

export type NearbyPlace = {
  id: string; name: string; address: string; location: Point;
  kind: 'shelter' | 'water'; waterUsage?: Facility['water_usage'];
  distanceM: number; rank: number;
};

export function nearbyPlaces(shelters: Shelter[], facilities: Facility[], origin: Point | null,
  radius: number, showShelters: boolean, showWater: boolean) {
  if (!origin) return { total: 0, items: [] as NearbyPlace[] };
  const candidates = [
    ...(showShelters ? shelters.map(s => ({ ...s, id: `shelter:${s.id}`, kind: 'shelter' as const })) : []),
    ...(showWater ? facilities.filter(f => f.kind === 'water').map(f => ({ ...f,
      id: `water:${f.id}`, kind: 'water' as const, address: f.address || '주소 미제공', waterUsage: f.water_usage })) : []),
  ].map(item => ({ ...item, distanceM: distanceMeters(origin, item.location) }))
    .filter(item => item.distanceM <= radius)
    .sort((a, b) => a.distanceM - b.distanceM || a.id.localeCompare(b.id));
  return { total: candidates.length, items: candidates.slice(0, 50).map((item, i) => ({ ...item, rank: i + 1 })) };
}
