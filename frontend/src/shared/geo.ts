import distance from '@turf/distance';
import pointToLineDistance from '@turf/point-to-line-distance';
import { lineString } from '@turf/helpers';
import type { Point } from './types';

export const toLngLat = (point: Point): [number, number] => [point.longitude, point.latitude];
export const distanceMeters = (a: Point, b: Point) => distance(toLngLat(a), toLngLat(b), { units: 'meters' });
export function distanceToPathMeters(point: Point, path: Point[]) {
  if (path.length < 2) return Infinity;
  return pointToLineDistance(toLngLat(point), lineString(path.map(toLngLat)), { units: 'meters' });
}
