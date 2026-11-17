import type { Map } from 'maplibre-gl';
import type { WalkingRoute } from '../shared/types';
import { updateWalkingRoutes } from './walkingRouteLayers';

/** Defer camera requests while a style reload temporarily removes route sources. */
export function createWalkingRouteRecovery(map: Map) {
  let initialized = false;
  let pendingFit = false;

  function update(routes: WalkingRoute[], selectedId: string | null, fit: boolean) {
    if (!map.getSource('walking-routes')) {
      pendingFit = fit;
      return;
    }
    updateWalkingRoutes(map, routes, selectedId, fit);
    pendingFit = false;
  }

  return {
    update,
    restore(routes: WalkingRoute[], selectedId: string | null, nearby: boolean) {
      // Rebuilding unchanged routes should preserve the camera; newer requests still fit.
      update(routes, selectedId, nearby && (!initialized || pendingFit));
      initialized = true;
    },
  };
}
