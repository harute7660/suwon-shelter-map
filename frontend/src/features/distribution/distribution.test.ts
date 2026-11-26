import { describe, expect, it, vi } from 'vitest';
import { collectionBounds, fetchRegions, filterDistricts, formatRegionValue, nearestProvince, parseRegionCollection, regionValue, sortedRegions } from './distribution';
import type { RegionFeature } from './types';

function feature(code: string, count: number | null, area = 2): RegionFeature {
  return { type: 'Feature', geometry: { type: 'Polygon', coordinates: [[[127, 37], [128, 37], [128, 38], [127, 37]]] },
    properties: { code, name: code, parent_code: '41', parent_name: '경기도', province: '경기도', area_km2: area,
      center: [127.1, 37.2], counts: { shelter: count, water: 0, fuel: 0, convenience: 0, supermarket: 0, pharmacy: 0, hospital: 0 } } };
}

describe('region metrics', () => {
  it('filters the shared map/list collection by district name inside the selected province', () => {
    const districts = ['수원시 장안구', '수원시 권선구', '수원시 팔달구', '수원시 영통구', '용인시 수지구'].map((name, index) => {
      const item = feature(String(41111 + index), 1); item.properties.name = name; return item;
    });
    const outsideProvince = feature('11110', 1); outsideProvince.properties.province = '서울특별시'; outsideProvince.properties.name = '수원 검색 테스트';
    expect(filterDistricts([...districts, outsideProvince], '경기도', ' 수원 ')).toHaveLength(4);
    expect(filterDistricts(districts, '경기도', '수원 장안')[0].properties.name).toBe('수원시 장안구');
    expect(filterDistricts(districts, '경기도', '')).toHaveLength(5);
    expect(filterDistricts(districts, '경기도', '없는 지역')).toEqual([]);
  });
  it('compares the proportion of shelters near water, independent of area or selected category', () => {
    const large = feature('41111', 100, 50), small = feature('41113', 30, 3);
    large.properties.water_access = { total_shelters: 100, nearby_shelters: 20 };
    small.properties.water_access = { total_shelters: 30, nearby_shelters: 15 };
    expect(sortedRegions([small, large], 'shelter', 'count')[0]).toBe(large);
    expect(sortedRegions([small, large], 'shelter', 'water_access')[0]).toBe(small);
    expect(regionValue(large, 'water', 'water_access')).toBe(20);
    expect(formatRegionValue(regionValue(small, 'shelter', 'water_access'), 'water_access')).toBe('50%');
  });
  it('keeps missing coverage and no shelters distinct from zero percent', () => {
    expect(formatRegionValue(regionValue(feature('41111', null), 'shelter', 'count'), 'count')).toBe('집계 없음');
    expect(formatRegionValue(regionValue(feature('41111', 0), 'shelter', 'count'), 'count')).toBe('0곳');
    const empty = feature('41111', 0), uncovered = feature('41113', 5);
    empty.properties.water_access = { total_shelters: 0, nearby_shelters: 0 };
    uncovered.properties.water_access = { total_shelters: 5, nearby_shelters: 0 };
    expect(regionValue(empty, 'shelter', 'water_access')).toBeNull();
    expect(regionValue(uncovered, 'shelter', 'water_access')).toBe(0);
    expect(regionValue(feature('41115', 5), 'shelter', 'water_access')).toBeNull();
    expect(sortedRegions([feature('41111', null), feature('41113', 0)], 'shelter', 'count')[0].properties.code).toBe('41113');
  });
  it('bounds only the selected regions, using polygon coordinates when no bbox exists', () => {
    const one = feature('41111', 2), two = feature('41113', 3);
    two.bbox = [126, 36, 127, 37];
    expect(collectionBounds([one, two])).toEqual([126, 36, 128, 38]);
    expect(collectionBounds([])).toBeUndefined();
  });
  it('selects a province near the origin without making GPS mandatory', () => {
    const gyeonggi = feature('41111', 1), seoul = feature('11110', 2);
    seoul.properties.province = '서울특별시'; seoul.properties.center = [126.98, 37.57];
    expect(nearestProvince([seoul, gyeonggi], null)).toBe('경기도');
    expect(nearestProvince([seoul, gyeonggi], { longitude: 126.99, latitude: 37.56 })).toBe('서울특별시');
  });
});

describe('public regional snapshots', () => {
  it('rejects malformed features, duplicate administrative codes and invalid counts', () => {
    const one = feature('41111', 5);
    expect(() => parseRegionCollection({ type: 'FeatureCollection', features: [one, one] })).toThrow();
    expect(() => parseRegionCollection({ type: 'FeatureCollection', features: [feature('41111', -1)] })).toThrow();
    expect(() => parseRegionCollection({ type: 'FeatureCollection', features: [feature('41111', 1.5)] })).toThrow();
    expect(() => parseRegionCollection({ type: 'FeatureCollection', features: [feature('41111', 5, 0)] })).toThrow();
  });
  it('normalizes an absent category to unknown, not zero', () => {
    const one = feature('41111', 5);
    delete (one.properties.counts as Partial<typeof one.properties.counts>).water;
    const parsed = parseRegionCollection({ type: 'FeatureCollection', features: [one] });
    expect(parsed.features[0].properties.counts.water).toBeNull();
  });
  it('rejects coverage counts that cannot describe the same shelter snapshot', () => {
    for (const access of [{ total_shelters: 4, nearby_shelters: 2 }, { total_shelters: 5, nearby_shelters: 6 }, { total_shelters: 5, nearby_shelters: -.1 }]) {
      const item = feature('41111', 5); item.properties.water_access = access;
      expect(() => parseRegionCollection({ type: 'FeatureCollection', features: [item] })).toThrow('급수시설 주변');
    }
  });
  it('handles failed HTTP responses before parsing and passes request cancellation through', async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: false });
    vi.stubGlobal('fetch', fetch);
    try {
      const controller = new AbortController();
      await expect(fetchRegions('/data/regions/index.json', controller.signal)).rejects.toThrow('다시 시도');
      expect(fetch).toHaveBeenCalledWith('/data/regions/index.json', { signal: controller.signal });
    } finally { vi.unstubAllGlobals(); }
  });
});
