import { distanceMeters } from '../../shared/geo';
import type { Point, Shelter } from '../../shared/types';

export function selectCandidates(origin: Point, shelters: Shelter[], limit = 3) {
  return [...shelters]
    .map(shelter => ({ ...shelter, straightDistanceM: distanceMeters(origin, shelter.location) }))
    .sort((a, b) => a.straightDistanceM - b.straightDistanceM || a.id.localeCompare(b.id))
    .slice(0, limit);
}
