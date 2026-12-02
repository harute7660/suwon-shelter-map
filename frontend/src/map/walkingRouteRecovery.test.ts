import { expect, it, vi } from 'vitest';
import type { Map } from 'maplibre-gl';
import type { WalkingRoute } from '../shared/types';
import { createWalkingRouteRecovery } from './walkingRouteRecovery';
import { fitWalkingRoutes } from './walkingRouteLayers';

const routes = [
  { shelter_id: 'a', path: [{ longitude: 127, latitude: 37 }, { longitude: 127.01, latitude: 37.01 }] },
  { shelter_id: 'b', path: [{ longitude: 128, latitude: 38 }, { longitude: 128.01, latitude: 38.01 }] },
] as WalkingRoute[];

function fixture() {
  let source: { setData: ReturnType<typeof vi.fn> } | undefined;
  const fitBounds = vi.fn();
  const map = { getSource: () => source, fitBounds,
    getContainer: () => ({ clientWidth: 1280, clientHeight: 720 }) } as unknown as Map;
  return { recovery: createWalkingRouteRecovery(map), fitBounds,
    removeSource() { source = undefined; },
    addSource() { source = { setData: vi.fn() }; return source; },
  };
}

it('refits a selected route without rewriting its geometry when the sidebar closes', () => {
  const setData = vi.fn(), fitBounds = vi.fn();
  const map = { getSource: () => ({ setData }), fitBounds,
    getContainer: () => ({ clientWidth: 1280, clientHeight: 720, closest: () => ({}) }) } as unknown as Map;
  fitWalkingRoutes(map, routes, 'b');
  expect(fitBounds).toHaveBeenCalledExactlyOnceWith([[128, 38], [128.01, 38.01]], expect.objectContaining({
    padding: { top: 100, bottom: 90, left: 90, right: 90 },
  }));
  expect(setData).not.toHaveBeenCalled();
});

it('fits the initial routes but preserves the camera when retrying unchanged routes', () => {
  const { recovery, fitBounds, addSource, removeSource } = fixture();
  recovery.update(routes, 'a', true);
  addSource();
  recovery.restore(routes, 'a', true);
  expect(fitBounds).toHaveBeenCalledTimes(1);
  removeSource();
  const rebuilt = addSource();
  recovery.restore(routes, 'a', true);
  expect(rebuilt.setData).toHaveBeenCalledTimes(1);
  expect(fitBounds).toHaveBeenCalledTimes(1);
});

it.each(['new routes', 'selection'] as const)('fits the latest %s received while the style is reloading', change => {
  const { recovery, fitBounds, addSource, removeSource } = fixture();
  addSource();
  recovery.restore(routes, 'a', true);
  fitBounds.mockClear();
  removeSource();
  const currentRoutes = change === 'new routes' ? [routes[1]] : routes;
  recovery.update(currentRoutes, 'b', true);
  expect(fitBounds).not.toHaveBeenCalled();
  const rebuilt = addSource();
  recovery.restore(currentRoutes, 'b', true);
  expect(fitBounds).toHaveBeenCalledExactlyOnceWith([[128, 38], [128.01, 38.01]], expect.any(Object));
  expect(rebuilt.setData.mock.lastCall?.[0].features.filter((feature: { properties: { active: boolean } }) => feature.properties.active))
    .toHaveLength(2);
  // Consume the deferred fit so another unchanged retry leaves the camera alone.
  removeSource();
  addSource();
  recovery.restore(currentRoutes, 'b', true);
  expect(fitBounds).toHaveBeenCalledTimes(1);
});

it('does not apply a deferred nearby fit after switching to region mode', () => {
  const { recovery, fitBounds, addSource, removeSource } = fixture();
  addSource();
  recovery.restore(routes, 'a', true);
  fitBounds.mockClear();
  removeSource();
  recovery.update(routes, 'b', true);
  const rebuilt = addSource();
  recovery.restore(routes, 'b', false);
  expect(rebuilt.setData).toHaveBeenCalledTimes(1);
  expect(fitBounds).not.toHaveBeenCalled();
  removeSource();
  addSource();
  recovery.restore(routes, 'b', true);
  expect(fitBounds).not.toHaveBeenCalled();
});

it('does not fit a route cleared before the style finishes reloading', () => {
  const { recovery, fitBounds, addSource, removeSource } = fixture();
  addSource();
  recovery.restore(routes, 'a', true);
  fitBounds.mockClear();
  removeSource();
  recovery.update(routes, 'b', true);
  recovery.update([], null, true);
  const rebuilt = addSource();
  recovery.restore([], null, true);
  expect(rebuilt.setData).toHaveBeenCalledExactlyOnceWith({ type: 'FeatureCollection', features: [] });
  expect(fitBounds).not.toHaveBeenCalled();
});
