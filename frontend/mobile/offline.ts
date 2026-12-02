import { distanceMeters } from '../src/shared/geo';
import { earthRadius } from '@turf/helpers';

export type Coordinates = [number, number];
export type Bounds = [number, number, number, number];
export type Center = { name: string; point: Coordinates };
export const KINDS = {
  shelter: ['대피소', '#246649'], water: ['급수시설', '#2769a0'], fuel: ['주유소', '#995413'],
  convenience: ['편의점', '#466c60'], supermarket: ['마트', '#715990'],
  hospital: ['병원·의원', '#a14c49'], pharmacy: ['약국', '#206a74'],
} as const;
export type Kind = keyof typeof KINDS;
export type Row = [id: string, name: string, kind: Kind, lon: number, lat: number, address: string, note: string];
export type Nearby = { row: Row; distance: number };
export type Area = [name: string, lon: number, lat: number];
export type Shape = { name: string; bounds: Bounds; center: Coordinates; polygons: Coordinates[][][] };
export type StreetData = { bounds: Bounds; date: string; ways: { class: 'major' | 'street' | 'path'; name: string; points: Coordinates[] }[] };
type Source = { provider: string; count: number; fetched_at: string; data_date?: string; source_url: string; license: string };
export type Manifest = {
  cells: Record<string, string[]>; districts: { code: string; bounds: Bounds }[];
  bounds: Bounds; boundaryDate: string; sources: Record<'shelters' | 'facilities' | 'pois', Source>; onlineURL: string;
};

export const campus: Center = { name: '경기대 수원캠퍼스 · 기본 위치', point: [127.0356, 37.3004] };
export const mapWidth = 400;
export const mapHeight = 250;

// Bounds for facility queries. The wider map viewport also includes visible
// streets and district names outside the search radius.
export function radiusBounds([lon, lat]: Coordinates, meters: number): Bounds {
  const radians = Math.PI / 180;
  const angular = (meters + 0.01) / earthRadius;
  const latDelta = angular / radians;
  const lonDelta = Math.asin(Math.sin(angular) / Math.cos(lat * radians)) / radians;
  return [lon - lonDelta, lat - latDelta, lon + lonDelta, lat + latDelta];
}

export function viewport(center: Coordinates, radius: number) {
  const sx = 111320 * Math.cos(center[1] * Math.PI / 180);
  const sy = 111195;
  const metersPerPixel = radius / (mapHeight * 0.45);
  function screen([lon, lat]: Coordinates): Coordinates {
    return [mapWidth / 2 + (lon - center[0]) * sx / metersPerPixel,
      mapHeight / 2 - (lat - center[1]) * sy / metersPerPixel];
  }
  function position(x: number, y: number): Coordinates {
    return [center[0] + (x - mapWidth / 2) * metersPerPixel / sx,
      center[1] - (y - mapHeight / 2) * metersPerPixel / sy];
  }
  const [west, south] = position(0, mapHeight);
  const [east, north] = position(mapWidth, 0);
  return { center, radius, screen, position, metersPerPixel, bounds: [west, south, east, north] as Bounds };
}
export function overlaps(a: Bounds, b: Bounds) {
  return a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];
}
export function inBounds([x, y]: Coordinates, b: Bounds) {
  return x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3];
}

const cache = new Map<string, Promise<unknown>>();
export function asset<T>(file: string): Promise<T> {
  const old = cache.get(file);
  if (old) return old as Promise<T>;
  const request = fetch('/data/' + file).then(response => {
    if (!response.ok) throw new Error('내장 자료를 열지 못했어요.');
    return response.json() as Promise<T>;
  }).catch(error => { if (cache.get(file) === request) cache.delete(file); throw error; });
  cache.set(file, request);
  if (cache.size > 48) cache.delete(cache.keys().next().value!);
  return request;
}
export function cellFiles(cells: Manifest['cells'], bounds: Bounds, kinds: Kind[]) {
  const civil = kinds.some(kind => kind === 'shelter' || kind === 'water');
  const places = kinds.some(kind => kind !== 'shelter' && kind !== 'water');
  const files: string[] = [];
  for (let x = Math.floor(bounds[0] * 8); x <= Math.floor(bounds[2] * 8); x++) {
    for (let y = Math.floor(bounds[1] * 8); y <= Math.floor(bounds[3] * 8); y++) {
      const key = x + '_' + y;
      for (const group of cells[key] ?? []) {
        if ((group === 'civil' && civil) || (group === 'places' && places)) files.push('cells/' + key + '-' + group + '.json');
      }
    }
  }
  return files;
}
export function nearby(rows: Row[], center: Coordinates, radius: number, kinds: Kind[]): Nearby[] {
  const bbox = radiusBounds(center, radius);
  const origin = { longitude: center[0], latitude: center[1] };
  const result = [];
  for (const row of rows) {
    if (!kinds.includes(row[2]) || !inBounds([row[3], row[4]], bbox)) continue;
    const distance = distanceMeters(origin, { longitude: row[3], latitude: row[4] });
    if (distance <= radius) result.push({ row, distance });
  }
  return result.sort((a, b) => a.distance - b.distance || a.row[0].localeCompare(b.row[0]));
}
export function formatDistance(meters: number) {
  return meters < 1000 ? Math.round(meters) + ' m' : (meters / 1000).toFixed(1) + ' km';
}
export function walkingLink(start: Coordinates, target: Row) {
  return 'https://map.kakao.com/link/by/walk/' + encodeURIComponent('출발 위치') + ',' + start[1] + ',' + start[0] +
    '/' + encodeURIComponent(target[1]) + ',' + target[4] + ',' + target[3];
}
