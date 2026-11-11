import type { Point } from '../shared/types';
import type { FilterSpecification } from 'maplibre-gl';

export type PoiCategory = 'convenience' | 'supermarket' | 'fuel' | 'pharmacy';
export type PoiVisibility = Record<PoiCategory, boolean>;
export type MapPoi = { id?: string; name: string; kind: string; category: PoiCategory; location: Point;
  address?: string; positionNote?: string; dataDate?: string; sourceUrl?: string };
type TileFeature = { sourceLayer?: string; properties: Record<string, unknown> | null;
  geometry: { type: string; coordinates?: unknown } };
const kinds: Record<string, string> = { convenience: '편의점', supermarket: '마트', fuel: '주유소', pharmacy: '약국' };

// Always compose from the original filter to preserve rank and geometry rules.
export function filterPois(original: FilterSpecification | undefined, visible: PoiVisibility): FilterSpecification {
  const hidden = Object.keys(kinds).filter(key => !visible[key as PoiCategory]);
  if (!hidden.length) return original ?? ['literal', true];
  return ['all', original ?? ['literal', true], ['!', ['in', ['get', 'subclass'], ['literal', hidden]]]] as FilterSpecification;
}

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
  return { name: name?.trim() || `${kind} (이름 미등록)`, kind, category: String(p.subclass) as PoiCategory,
    location: { longitude: xy[0], latitude: xy[1] } };
}
