import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseRegionCollection } from './distribution';
import { fetchWaterShelters, filterWaterShelters, parseWaterShelters } from './waterShelters';
import type { RegionFeature, WaterShelterCollection } from './types';

const district: RegionFeature = { type: 'Feature', geometry: { type: 'Polygon', coordinates: [] }, properties: {
  code: '41111', name: '수원시 장안구', parent_code: '41', parent_name: '경기도', province: '경기도', center: [127.03, 37.3], area_km2: 33,
  counts: { shelter: 4, water: 2, fuel: 0, convenience: 0, supermarket: 0, pharmacy: 0, hospital: 0 },
  water_access: { total_shelters: 4, nearby_shelters: 2 },
} };
function snapshot(): WaterShelterCollection {
  return { type: 'FeatureCollection', meta: { schema_version: 1, radius_m: 500, distance_method: 'haversine', district_code: '41111', total_shelters: 4, nearby_shelters: 2 },
    features: ['4111166000', '4111156000'].map((dong_code, index) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [127.03, 37.3] },
      properties: { id: `s${index}`, name: `대피소 ${index}`, address: '수원시 장안구', dong_code, district_code: '41111',
        nearest_water_id: 'water-outside-region', nearest_water_name: '인접 지역 급수시설', nearest_water_address: '다른 구', water_distance_m: index ? 500 : 0 } })),
  };
}

describe('water-adjacent shelter snapshots', () => {
  it('loads every generated district and dong without count or schema mismatches', () => {
    const root = resolve(process.cwd(), 'public/data/regions');
    const read = (path: string) => JSON.parse(readFileSync(resolve(root, path), 'utf8'));
    const index = parseRegionCollection(read('index.json'));
    expect(index.features.length).toBeGreaterThan(0);
    for (const area of index.features) {
      const code = area.properties.code;
      const points = parseWaterShelters(read(`water-access/${code}.json`), area);
      const dongs = parseRegionCollection(read(`dongs/${code}.json`));
      const selected = dongs.features.flatMap(dong => filterWaterShelters(points, dong).features);
      expect(selected.map(item => item.properties.id).sort()).toEqual(points.features.map(item => item.properties.id).sort());
    }
  });
  it('accepts the inclusive 500m boundary and water in an adjacent administrative area', () => {
    expect(parseWaterShelters(snapshot(), district).features).toHaveLength(2);
  });
  it('validates optional linked water coordinates without guessing missing coordinates', () => {
    const data = snapshot();
    data.features[0].properties.nearest_water_coordinates = [127.03, 37.3];
    expect(parseWaterShelters(data, district).features[0].properties.nearest_water_coordinates).toEqual([127.03, 37.3]);
    data.features[0].properties.nearest_water_coordinates = [37.3, 127.03];
    expect(() => parseWaterShelters(data, district)).toThrow('급수시설 좌표');
  });
  it('rejects stale counts, wrong districts, duplicate IDs and out-of-radius records', () => {
    const count = snapshot(); count.meta.total_shelters = 5;
    const wrong = snapshot(); wrong.meta.district_code = '41113';
    const duplicate = snapshot(); duplicate.features[1].properties.id = 's0';
    const far = snapshot(); far.features[1].properties.water_distance_m = 500.001;
    const coordinates = snapshot(); coordinates.features[0].geometry.coordinates = [37.3, 127.03];
    for (const data of [count, wrong, duplicate, far, coordinates]) expect(() => parseWaterShelters(data, district)).toThrow();
  });
  it('filters by exact dong code and refuses to show a partial list as the whole region', () => {
    const dong = { ...district, properties: { ...district.properties, code: '4111166000', water_access: { total_shelters: 2, nearby_shelters: 1 } } };
    const data = snapshot();
    expect(filterWaterShelters(data, null)).toBe(data);
    expect(filterWaterShelters(data, dong).features.map(f => f.properties.id)).toEqual(['s0']);
    dong.properties.water_access.nearby_shelters = 2;
    expect(() => filterWaterShelters(data, dong)).toThrow('일치하지 않습니다');
  });
  it('accepts a genuine empty district snapshot without inventing matches', () => {
    const empty = snapshot(); empty.features = []; empty.meta.nearby_shelters = 0;
    const withoutMatches = { ...district, properties: { ...district.properties, water_access: { total_shelters: 4, nearby_shelters: 0 } } };
    expect(parseWaterShelters(empty, withoutMatches).features).toEqual([]);
  });
  it('reports HTTP failure rather than returning an empty list and passes the abort signal', async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: false }); vi.stubGlobal('fetch', fetch);
    try {
      const request = new AbortController();
      await expect(fetchWaterShelters(district, request.signal)).rejects.toThrow('다시 시도');
      expect(fetch).toHaveBeenCalledWith('/data/regions/water-access/41111.json', { signal: request.signal });
    } finally { vi.unstubAllGlobals(); }
  });
});
