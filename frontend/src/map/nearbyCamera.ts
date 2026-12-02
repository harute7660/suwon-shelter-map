import type { Map } from 'maplibre-gl';
import type { WalkingRoute } from '../shared/types';
import { updateWalkingRoutes } from './walkingRouteLayers';

export function nearbyCameraPadding(width: number, drawerOpen = true) {
  return { top: 70, right: 55, bottom: 60, left: width >= 960 ? (drawerOpen ? 370 : 55) : 20 };
}

export function captureNearbyCamera(map: Map) {
  const { clientWidth: width, clientHeight: height } = map.getContainer();
  return { width, height, center: map.getCenter(), zoom: map.getZoom(), pitch: map.getPitch(),
    bearing: map.getBearing(), padding: map.getPadding() };
}

export function restoreNearbyCamera(map: Map, snapshot: ReturnType<typeof captureNearbyCamera>, routes: WalkingRoute[], selectedRouteId: string | null) {
  const { width, height, ...camera } = snapshot;
  const container = map.getContainer();
  const resized = width !== container.clientWidth || height !== container.clientHeight;
  const view = { ...camera, padding: resized ? nearbyCameraPadding(container.clientWidth, !container.closest?.('.drawer-closed')) : camera.padding };
  if (resized && routes.length) {
    // An old desktop fit can put the route under the side panel on a narrow screen.
    // Start from a valid nearby view, then fit preserved routes to the current layout.
    map.jumpTo(view);
    updateWalkingRoutes(map, routes, selectedRouteId, true);
  } else map.easeTo({ ...view, duration: 500 });
}
