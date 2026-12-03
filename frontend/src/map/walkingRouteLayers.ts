import type { Map, GeoJSONSource } from 'maplibre-gl';
import type { WalkingRoute } from '../shared/types';
import { routeGeometry, routeBounds } from '../features/routes/routeGeometry';

export function addWalkingRouteLayers(map: Map) {
  map.addSource('walking-routes', { type: 'geojson', data: routeGeometry([], null) });
  map.addLayer({ id: 'walking-route-halo', source: 'walking-routes', type: 'line', filter: ['==', '$type', 'LineString'],
    layout: { 'line-join': 'round', 'line-cap': 'round' },
    paint: { 'line-color': '#ffffff', 'line-width': 9, 'line-opacity': ['case', ['get', 'active'], .95, .35] } });
  map.addLayer({ id: 'walking-route-lines', source: 'walking-routes', type: 'line', filter: ['==', '$type', 'LineString'],
    layout: { 'line-join': 'round', 'line-cap': 'round' },
    paint: { 'line-color': ['get', 'color'], 'line-width': ['case', ['get', 'active'], 5, 3], 'line-opacity': ['case', ['get', 'active'], .95, .3] } });
  map.addLayer({ id: 'walking-route-ends', source: 'walking-routes', type: 'circle', filter: ['==', '$type', 'Point'],
    paint: { 'circle-radius': ['case', ['get', 'comparison'], 5, 13], 'circle-color': ['get', 'color'], 'circle-stroke-color': '#ffffff', 'circle-stroke-width': ['case', ['get', 'comparison'], 2, 3],
      'circle-opacity': ['case', ['get', 'active'], 1, .5] } });
  map.addLayer({ id: 'walking-route-numbers', source: 'walking-routes', type: 'symbol', filter: ['==', '$type', 'Point'],
    layout: { 'text-field': ['case', ['get', 'comparison'], '', ['to-string', ['get', 'rank']]], 'text-font': ['Noto Sans Regular'], 'text-size': 12, 'text-allow-overlap': true },
    paint: { 'text-color': '#ffffff' } });
}

export function updateWalkingRoutes(map: Map, routes: WalkingRoute[], selectedId: string | null, fit: boolean) {
  const source = map.getSource('walking-routes') as GeoJSONSource | undefined;
  if (!source) return;
  source.setData(routeGeometry(routes, selectedId));
  if (fit) fitWalkingRoutes(map, routes, selectedId);
}

export function fitWalkingRoutes(map: Map, routes: WalkingRoute[], selectedId: string | null) {
  const bounds = routeBounds(routes, selectedId);
  if (bounds) {
    const container = map.getContainer();
    const { clientWidth: width, clientHeight: height } = container;
    // Replace the padding left by location flyTo; adding it again can push routes off-screen.
    map.fitBounds(bounds, { maxZoom: 16.5, duration: 650, absolutePadding: true,
      padding: width >= 960 ? { top: 100, bottom: 90, left: container.closest?.('.drawer-closed') ? 90 : 400, right: 90 }
        : { top: Math.min(320, height * .46), bottom: Math.min(190, height * .27), left: 30, right: 45 },
    });
  }
}
