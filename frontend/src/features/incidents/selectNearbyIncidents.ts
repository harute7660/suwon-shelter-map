import { distanceToPathMeters } from '../../shared/geo';
import type { Incident, WalkingRoute } from '../../shared/types';

export function selectNearbyIncidents(incidents: Incident[], routes: WalkingRoute[], radiusM = 100) {
  return incidents.filter(incident => routes.some(route => distanceToPathMeters(incident.location, route.path) <= radiusM));
}
