import type { BBox } from 'geojson';
import type { Point } from '../../shared/types';
import type { RegionCategory, RegionCollection, RegionFeature, RegionMetric, RegionProperties } from './types';

export const CATEGORY_OPTIONS: { id: RegionCategory; label: string; color: string }[] = [
  { id: 'shelter', label: '대피소', color: '#285f53' },
  { id: 'water', label: '비상급수시설', color: '#1768b5' },
  { id: 'fuel', label: '주유소', color: '#96601d' },
  { id: 'convenience', label: '편의점', color: '#32826b' },
  { id: 'supermarket', label: '마트', color: '#7962aa' },
  { id: 'hospital', label: '병원', color: '#b85b49' },
  { id: 'pharmacy', label: '약국', color: '#187b87' },
];
export const EMPTY_REGIONS: RegionCollection = { type: 'FeatureCollection', features: [] };

export function regionValue(feature: RegionFeature, category: RegionCategory, metric: RegionMetric): number | null {
  if (metric === 'water_access') {
    const access = feature.properties.water_access;
    if (!access || !Number.isInteger(access.total_shelters) || access.total_shelters <= 0
      || !Number.isInteger(access.nearby_shelters) || access.nearby_shelters < 0
      || access.nearby_shelters > access.total_shelters
      || access.total_shelters !== feature.properties.counts.shelter) return null;
    return access.nearby_shelters / access.total_shelters * 100;
  }
  const count = feature.properties.counts[category];
  if (count === null || count === undefined || !Number.isFinite(count) || count < 0) return null;
  return count;
}

export function formatRegionValue(value: number | null, metric: RegionMetric): string {
  if (value === null || !Number.isFinite(value)) return '집계 없음';
  return metric === 'count' ? `${value.toLocaleString('ko-KR')}곳`
    : `${value.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}%`;
}

export function waterAccessSummary(feature: RegionFeature): string {
  const access = feature.properties.water_access;
  if (!access) return '집계 없음';
  if (access.total_shelters === 0) return '등록 대피소 없음';
  return `${access.total_shelters.toLocaleString('ko-KR')}곳 중 ${access.nearby_shelters.toLocaleString('ko-KR')}곳`;
}

export function collectionBounds(features: RegionFeature[]): BBox | undefined {
  if (!features.length) return undefined;
  let west = Infinity, south = Infinity, east = -Infinity, north = -Infinity;
  for (const feature of features) {
    if (feature.bbox?.length === 4) {
      west = Math.min(west, feature.bbox[0]); south = Math.min(south, feature.bbox[1]);
      east = Math.max(east, feature.bbox[2]); north = Math.max(north, feature.bbox[3]);
      continue;
    }
    const polygons = feature.geometry.type === 'Polygon' ? [feature.geometry.coordinates] : feature.geometry.coordinates;
    for (const polygon of polygons) for (const ring of polygon) for (const [longitude, latitude] of ring) {
      west = Math.min(west, longitude); south = Math.min(south, latitude);
      east = Math.max(east, longitude); north = Math.max(north, latitude);
    }
  }
  return Number.isFinite(west) ? [west, south, east, north] : undefined;
}

export function nearestProvince(features: RegionFeature[], origin: Point | null): string {
  if (!origin) return features.some(feature => feature.properties.province === '경기도') ? '경기도' : features[0]?.properties.province ?? '';
  const cosLat = Math.cos(origin.latitude * Math.PI / 180);
  let nearest: RegionFeature | undefined, best = Infinity;
  for (const feature of features) {
    const [lon, lat] = feature.properties.center;
    const distance = ((lon - origin.longitude) * cosLat) ** 2 + (lat - origin.latitude) ** 2;
    if (distance < best) { best = distance; nearest = feature; }
  }
  return nearest?.properties.province ?? '';
}

export function sortedRegions(features: RegionFeature[], category: RegionCategory, metric: RegionMetric): RegionFeature[] {
  return [...features].sort((a, b) => (regionValue(b, category, metric) ?? -1) - (regionValue(a, category, metric) ?? -1)
    || a.properties.name.localeCompare(b.properties.name, 'ko'));
}

export function filterDistricts(features: RegionFeature[], province: string, query: string): RegionFeature[] {
  const words = query.normalize('NFKC').trim().toLocaleLowerCase('ko-KR').split(/\s+/).filter(Boolean);
  return features.filter(feature => (!province || feature.properties.province === province)
    && words.every(word => feature.properties.name.normalize('NFKC').toLocaleLowerCase('ko-KR').includes(word)));
}

/** Validate the public snapshot rather than displaying missing values as zero. */
export function parseRegionCollection(value: unknown): RegionCollection {
  if (!value || typeof value !== 'object') throw new Error('지역 데이터 형식을 확인해 주세요.');
  const collection = value as RegionCollection;
  if (collection.type !== 'FeatureCollection' || !Array.isArray(collection.features)) throw new Error('지역 데이터 형식을 확인해 주세요.');
  const codes = new Set<string>();
  for (const feature of collection.features) {
    const p: RegionProperties | undefined = feature?.properties;
    if (feature?.type !== 'Feature' || !['Polygon', 'MultiPolygon'].includes(feature.geometry?.type)
      || !p || typeof p.code !== 'string' || !/^\d{5,10}$/.test(p.code) || codes.has(p.code)
      || typeof p.name !== 'string' || typeof p.province !== 'string' || !p.counts
      || !Array.isArray(p.center) || p.center.length !== 2 || !p.center.every(Number.isFinite)
      || !Number.isFinite(p.area_km2) || p.area_km2 <= 0) throw new Error('지역 경계 또는 집계 정보를 확인해 주세요.');
    codes.add(p.code);
    for (const category of CATEGORY_OPTIONS) {
      const count = p.counts[category.id];
      if (count === undefined) p.counts[category.id] = null;
      else if (count !== null && (!Number.isInteger(count) || count < 0)) throw new Error('시설 집계 정보를 확인해 주세요.');
    }
    const access = p.water_access;
    if (access !== undefined && (!access || !Number.isInteger(access.total_shelters)
      || !Number.isInteger(access.nearby_shelters) || access.total_shelters !== p.counts.shelter
      || access.nearby_shelters < 0 || access.nearby_shelters > access.total_shelters)) {
      throw new Error('급수시설 주변 대피소 집계 정보를 확인해 주세요.');
    }
  }
  return collection;
}

export async function fetchRegions(path: string, signal: AbortSignal): Promise<RegionCollection> {
  const response = await fetch(path, { signal });
  if (!response.ok) throw new Error('지역별 분포를 불러오지 못했습니다. 다시 시도해 주세요.');
  return parseRegionCollection(await response.json());
}
