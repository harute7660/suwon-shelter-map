import { expect, it, vi } from 'vitest';
import type { Map } from 'maplibre-gl';
import type { WalkingRoute } from '../shared/types';
import { restoreNearbyCamera, type captureNearbyCamera } from './nearbyCamera';
import { updateWalkingRoutes } from './walkingRouteLayers';

vi.mock('./walkingRouteLayers', () => ({ updateWalkingRoutes: vi.fn() }));
const snapshot = { width: 1365, height: 800, center: { lng: 127.03, lat: 37.3 }, zoom: 14, pitch: 45, bearing: 10,
  padding: { top: 100, bottom: 90, left: 400, right: 90 } } as ReturnType<typeof captureNearbyCamera>;
function fakeMap(width: number, height = 800) {
  return { getContainer: () => ({ clientWidth: width, clientHeight: height }), jumpTo: vi.fn(), easeTo: vi.fn() };
}
it('restores the original camera exactly when the viewport has not changed', () => {
  const map = fakeMap(1365);
  restoreNearbyCamera(map as unknown as Map, snapshot, [], null);
  expect(map.easeTo).toHaveBeenCalledWith({ center: snapshot.center, zoom: 14, pitch: 45, bearing: 10, padding: snapshot.padding, duration: 500 });
  expect(map.jumpTo).not.toHaveBeenCalled();
});
it('replaces stale desktop padding when returning on mobile without routes', () => {
  const map = fakeMap(390);
  restoreNearbyCamera(map as unknown as Map, snapshot, [], null);
  expect(map.easeTo).toHaveBeenCalledWith(expect.objectContaining({ center: snapshot.center, padding: { top: 70, right: 55, bottom: 60, left: 20 } }));
  expect(map.jumpTo).not.toHaveBeenCalled();
});
it('refits preserved routes on resize using the current layout and selected route', () => {
  const map = fakeMap(390, 740);
  const routes = [{ shelter_id: 'selected-route' }] as WalkingRoute[];
  restoreNearbyCamera(map as unknown as Map, snapshot, routes, 'selected-route');
  expect(map.jumpTo).toHaveBeenCalledWith(expect.objectContaining({ padding: { top: 70, right: 55, bottom: 60, left: 20 } }));
  expect(updateWalkingRoutes).toHaveBeenCalledWith(map, routes, 'selected-route', true);
  expect(map.easeTo).not.toHaveBeenCalled();
});
