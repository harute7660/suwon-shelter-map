import type { FeatureCollection, LineString, Point as GeoPoint } from 'geojson';
import type { WalkingRoute } from '../../shared/types';

export const ROUTE_COLORS = ['#2563c5', '#168571', '#8850b3'];

// A direct-destination response is tagged with its kind; a comparison can return just one shelter.
export function isComparedShelter(route: WalkingRoute) { return route.destinationKind === undefined; }

export function formatWalkTime(seconds: number) {
  if (seconds < 60) return '1분 미만';
  const minutes = Math.ceil(seconds / 60);
  return minutes < 60 ? `약 ${minutes}분` : `약 ${Math.floor(minutes / 60)}시간${minutes % 60 ? ` ${minutes % 60}분` : ''}`;
}

export function routeGeometry(routes: WalkingRoute[], selectedId: string | null): FeatureCollection<LineString | GeoPoint> {
  const features: FeatureCollection<LineString | GeoPoint>['features'] = [];
  routes.forEach((route, index) => {
    if (route.path.length < 2) return;
    const coordinates = route.path.map(p => [p.longitude, p.latitude]);
    const properties = { id: route.shelter_id, rank: index + 1, comparison: isComparedShelter(route),
      color: ROUTE_COLORS[index % ROUTE_COLORS.length], active: selectedId === null || selectedId === route.shelter_id };
    features.push(
      { type: 'Feature', properties, geometry: { type: 'LineString', coordinates } },
      { type: 'Feature', properties, geometry: { type: 'Point', coordinates: coordinates[coordinates.length - 1] } },
    );
  });
  return { type: 'FeatureCollection', features };
}

export function routeBounds(routes: WalkingRoute[], selectedId: string | null): [[number, number], [number, number]] | null {
  let west = Infinity, south = Infinity, east = -Infinity, north = -Infinity;
  for (const route of routes) {
    if (selectedId !== null && route.shelter_id !== selectedId) continue;
    for (const { longitude, latitude } of route.path) {
      west = Math.min(west, longitude);
      south = Math.min(south, latitude);
      east = Math.max(east, longitude);
      north = Math.max(north, latitude);
    }
  }
  return west === Infinity ? null : [[west, south], [east, north]];
}
