import type { Point } from '../shared/types';

export type MapPoi = { name: string; kind: string; location: Point };
type TileFeature = { sourceLayer?: string; properties: Record<string, unknown> | null;
  geometry: { type: string; coordinates?: unknown } };
const kinds: Record<string, string> = { convenience: '편의점', supermarket: '마트', fuel: '주유소' };

export function readPoi(feature: TileFeature): MapPoi | null {
  if (feature.sourceLayer !== 'poi' || feature.geometry.type !== 'Point') return null;
  const p = feature.properties ?? {};
  // `class=fuel` also includes charging_station; only use the specific subclass.
  const kind = kinds[String(p.subclass)];
  const xy = feature.geometry.coordinates;
  if (!kind || !Array.isArray(xy) || xy.length < 2 ||
    !Number.isFinite(xy[0]) || !Number.isFinite(xy[1]) ||
    Math.abs(xy[0]) > 180 || Math.abs(xy[1]) > 90) return null;
  const name = [p['name:ko'], p.name, p['name:nonlatin'], p.name_en]
    .find(value => typeof value === 'string' && value.trim()) as string | undefined;
  return { name: name?.trim() || `${kind} (이름 미등록)`, kind,
    location: { longitude: xy[0], latitude: xy[1] } };
}
