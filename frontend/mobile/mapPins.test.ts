import { describe, expect, it } from 'vitest';
import { describeMapPins, getMapPins } from './mapPins';
import type { Nearby } from './offline';

const rows: Nearby[] = Array.from({ length: 35 }, (_, n) => ({
  distance: n,
  row: [String(n), '시설 ' + n, 'shelter', 127, 37, '', ''],
}));

describe('offline map facility count', () => {
  it('counts only the ranked pins, including the selected result exactly once', () => {
    const subset = getMapPins(rows, '32');
    expect(subset.pins).toHaveLength(25);
    expect(subset.pins[24]).toBe(rows[32]);
    expect(describeMapPins(35, subset, rows[2])).toBe('검색 35곳 중 가까운 24곳 표시 + 선택한 시설 1곳');
    expect(describeMapPins(35, getMapPins(rows, '0'), null)).toBe('검색 35곳 중 가까운 24곳 표시');
  });

  it('identifies a linked facility outside the ranked pins, including when all search results fit', () => {
    const map = getMapPins(rows.slice(0, 3), '1');
    expect(describeMapPins(3, map, rows[34])).toBe('검색 3곳 · 지도 3곳 표시 + 연결 급수시설 1곳');
    expect(describeMapPins(0, getMapPins([], null), null)).toBe('검색 0곳 · 지도 0곳 표시');
  });
});
