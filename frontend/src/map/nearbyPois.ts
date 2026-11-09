import { VectorTile } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';
import type { Point } from '../shared/types';
import { distanceMeters } from '../shared/geo';
import { readPoi, type MapPoi } from './poi';

const ZOOM = 14;
const TTL = 10 * 60_000;
const cache = new Map<string, { time: number; items: MapPoi[] }>();
let manifest: { time: number; template: string } | undefined;
export function nearbyTileIds(origin: Point, radiusM: number): Array<[number, number]> {
  if (!Number.isFinite(radiusM) || radiusM < 0 || radiusM > 5000 ||
    !Number.isFinite(origin.latitude) || !Number.isFinite(origin.longitude) ||
    origin.latitude < 30 || origin.latitude > 44 || origin.longitude < 120 || origin.longitude > 135) throw new Error('지원 범위 밖의 위치입니다.');
  const dy = radiusM / 110_000;
  const dx = radiusM / (110_000 * Math.cos((origin.latitude + dy) * Math.PI / 180));
  const x = (lon: number) => Math.floor((lon + 180) / 360 * 2 ** ZOOM);
  const y = (lat: number) => Math.floor((1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * 2 ** ZOOM);
  const result: Array<[number, number]> = [];
  for (let tx = x(origin.longitude - dx); tx <= x(origin.longitude + dx); tx++) {
    for (let ty = y(origin.latitude + dy); ty <= y(origin.latitude - dy); ty++) result.push([tx, ty]);
  }
  if (result.length > 80) throw new Error('조회 범위가 너무 넓습니다.');
  return result;
}
export function selectNearbyPois(items: MapPoi[], origin: Point, radiusM: number): MapPoi[] {
  const unique = new Map<string, MapPoi>();
  for (const item of items) {
    if (distanceMeters(origin, item.location) > radiusM) continue;
    // Buffered tile edges can repeat the same point in adjacent tiles.
    const key = `${item.category}:${item.name}:${item.location.longitude.toFixed(6)}:${item.location.latitude.toFixed(6)}`;
    unique.set(key, item);
  }
  return [...unique.values()];
}
async function checkedFetch(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(20_000)]) });
  if (!response.ok) throw new Error(`지도 시설 조회 실패 (${response.status})`);
  return response;
}
export async function loadNearbyPois(origin: Point, radiusM: number, signal: AbortSignal): Promise<MapPoi[]> {
  const ids = nearbyTileIds(origin, radiusM);
  if (!manifest || Date.now() - manifest.time > TTL) {
    const data = await (await checkedFetch('https://tiles.openfreemap.org/planet', signal)).json();
    const template: unknown = data.tiles?.[0];
    if (typeof template !== 'string' || !template.startsWith('https://tiles.openfreemap.org/') || !template.includes('{z}/{x}/{y}')) throw new Error('지도 시설 주소를 확인하지 못했습니다.');
    manifest = { time: Date.now(), template };
  }
  const template = manifest.template;
  const batches: MapPoi[][] = [];
  let next = 0;
  // Fixed-detail tiles are limited to the search radius, never the whole viewport/world.
  await Promise.all(Array.from({ length: Math.min(4, ids.length) }, async () => {
    while (next < ids.length) {
      signal.throwIfAborted();
      const [x, y] = ids[next++];
      const url = template.replace('{z}', String(ZOOM)).replace('{x}', String(x)).replace('{y}', String(y));
      const cached = cache.get(url);
      if (cached && Date.now() - cached.time < TTL) { batches.push(cached.items); continue; }
      const tile = new VectorTile(new PbfReader(new Uint8Array(await (await checkedFetch(url, signal)).arrayBuffer())));
      const layer = tile.layers.poi;
      const items: MapPoi[] = [];
      if (layer) for (let i = 0; i < layer.length; i++) {
        const feature = layer.feature(i);
        if (!['convenience', 'supermarket', 'fuel'].includes(String(feature.properties.subclass))) continue;
        const geo = feature.toGeoJSON(x, y, ZOOM);
        const poi = readPoi({ ...geo, sourceLayer: 'poi' });
        if (poi) items.push(poi);
      }
      cache.set(url, { time: Date.now(), items });
      if (cache.size > 128) cache.delete(cache.keys().next().value!);
      batches.push(items);
    }
  }));
  signal.throwIfAborted();
  return selectNearbyPois(batches.flat(), origin, radiusM);
}
