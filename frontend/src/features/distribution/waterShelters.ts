import type { RegionFeature, WaterShelterCollection } from './types';

/** Keep zero matches distinct from an unavailable or incompatible snapshot. */
export function parseWaterShelters(value: unknown, district: RegionFeature): WaterShelterCollection {
  if (!value || typeof value !== 'object') throw new Error('대피소 데이터 형식을 확인해 주세요.');
  const data = value as WaterShelterCollection;
  const access = district.properties.water_access;
  if (data.type !== 'FeatureCollection' || !Array.isArray(data.features) || !data.meta
    || data.meta.schema_version !== 1 || data.meta.radius_m !== 500 || data.meta.distance_method !== 'haversine'
    || data.meta.district_code !== district.properties.code || !access
    || data.meta.total_shelters !== access.total_shelters || data.meta.nearby_shelters !== access.nearby_shelters
    || data.features.length !== access.nearby_shelters) throw new Error('지역 집계와 대피소 데이터가 일치하지 않습니다.');
  const ids = new Set<string>();
  for (const feature of data.features) {
    const p = feature?.properties;
    const point = feature?.geometry;
    if (feature?.type !== 'Feature' || point?.type !== 'Point' || !Array.isArray(point.coordinates)
      || point.coordinates.length !== 2 || !point.coordinates.every(Number.isFinite)
      || point.coordinates[0] < 120 || point.coordinates[0] > 135 || point.coordinates[1] < 30 || point.coordinates[1] > 45
      || !p || typeof p.id !== 'string' || !p.id || ids.has(p.id) || typeof p.name !== 'string' || typeof p.address !== 'string'
      || typeof p.dong_code !== 'string' || !/^\d{10}$/.test(p.dong_code) || p.district_code !== district.properties.code
      || !p.dong_code.startsWith(p.district_code) || typeof p.nearest_water_id !== 'string'
      || typeof p.nearest_water_name !== 'string' || typeof p.nearest_water_address !== 'string'
      || !Number.isFinite(p.water_distance_m) || p.water_distance_m < 0 || p.water_distance_m > 500) {
      throw new Error('급수시설 주변 대피소 위치·거리 정보를 확인해 주세요.');
    }
    ids.add(p.id);
    const water = p.nearest_water_coordinates;
    // Older bundles still show their recorded name/distance, without inventing a pin.
    if (water !== undefined && (!Array.isArray(water) || water.length !== 2 || !water.every(Number.isFinite)
      || water[0] < 120 || water[0] > 135 || water[1] < 30 || water[1] > 45)) {
      throw new Error('연결된 급수시설 좌표를 확인해 주세요.');
    }
  }
  return data;
}

export function filterWaterShelters(data: WaterShelterCollection, dong: RegionFeature | null): WaterShelterCollection {
  if (!dong) return data;
  const features = data.features.filter(feature => feature.properties.dong_code === dong.properties.code);
  if (features.length !== dong.properties.water_access?.nearby_shelters) {
    throw new Error('동별 집계와 대피소 데이터가 일치하지 않습니다.');
  }
  return { ...data, features };
}

export async function fetchWaterShelters(district: RegionFeature, signal: AbortSignal) {
  const response = await fetch(`/data/regions/water-access/${encodeURIComponent(district.properties.code)}.json`, { signal });
  if (!response.ok) throw new Error('조건에 맞는 대피소를 불러오지 못했습니다. 다시 시도해 주세요.');
  return parseWaterShelters(await response.json(), district);
}
