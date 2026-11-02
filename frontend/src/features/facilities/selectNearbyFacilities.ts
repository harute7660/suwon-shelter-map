import { distanceMeters } from '../../shared/geo';
import type { Facility, Point } from '../../shared/types';

export function selectNearbyFacilities(origin: Point, facilities: Facility[], limit = 5) {
  return facilities.map(item => ({ ...item, straightDistanceM: distanceMeters(origin, item.location) }))
    .sort((a, b) => a.straightDistanceM - b.straightDistanceM || a.id.localeCompare(b.id)).slice(0, limit);
}
