import { describe, expect, it } from 'vitest';
import type { Shelter } from '../shared/types';
import { groupSheltersByRegion, layoutRegionLabels, type RegionAnchor } from './shelterRegions';

const shelter = (id: string, address: string, longitude = 127, latitude = 37.5): Shelter => ({
  id, name: `TEST ONLY ${id}`, address, location: { longitude, latitude },
});

describe('province overview counts', () => {
  it('keeps adjacent Seoul and Gyeonggi shelters in separate address groups', () => {
    const result = groupSheltersByRegion([
      shelter('a', '서울특별시 서초구 테스트로 1'),
      shelter('b', '경기도 과천시 테스트로 2', 127.001),
      shelter('c', '서울특별시 강남구 테스트로 3', 127.01),
    ]);
    expect(result.map(r => [r.name, r.count])).toEqual([['서울특별시', 2], ['경기도', 1]]);
    expect(result[0].center.longitude).toBeCloseTo(127.005);
  });

  it('preserves source names and includes unrecognised addresses without guessing', () => {
    const result = groupSheltersByRegion([
      shelter('a', '  강원특별자치도\t원주시 테스트로 1'),
      shelter('b', '전남광주통합특별시 테스트로 2'),
      shelter('c', '전라남도 테스트로 3'),
      shelter('d', 'TEST ONLY missing province'),
      shelter('e', ''),
    ]);
    expect(result.map(r => [r.name, r.count])).toEqual([
      ['강원특별자치도', 1], ['전남광주통합특별시', 1], ['전라남도', 1], ['지역 미확인', 2],
    ]);
    expect(result.reduce((sum, r) => sum + r.count, 0)).toBe(5);
    expect(groupSheltersByRegion([])).toEqual([]);
  });
});

describe('readable province labels', () => {
  it.each([[896, 570], [390, 641], [320, 641]])('keeps 17 dense labels separate on a %s x %s map', (width, height) => {
    const anchors: RegionAnchor[] = Array.from({ length: 17 }, (_, i) => ({
      region: { name: `TEST ONLY ${i}`, count: i + 1, center: { longitude: 127, latitude: 36 } },
      x: width * .6 + (i % 3) * 6, y: 100 + i * (height - 210) / 17,
    }));
    const labels = layoutRegionLabels(anchors, width, height);
    expect(labels).toHaveLength(17);
    for (const [index, label] of labels.entries()) {
      expect(label.left).toBeGreaterThanOrEqual(0);
      expect(label.top).toBeGreaterThanOrEqual(0);
      expect(label.left + label.width).toBeLessThanOrEqual(width);
      expect(label.top + label.height).toBeLessThanOrEqual(height);
      for (const other of labels.slice(index + 1)) {
        const overlaps = label.left < other.left + other.width && label.left + label.width > other.left
          && label.top < other.top + other.height && label.top + label.height > other.top;
        expect(overlaps).toBe(false);
      }
    }
  });
});
