import { describe, expect, it } from 'vitest';
import { cellFiles, formatDistance, nearby, viewport, walkingLink } from './offline';
import type { Bounds, Coordinates, Row } from './offline';

const center: Coordinates = [127.0356, 37.3004];
const water: Row = ['w', '비상급수시설', 'water', 127.036, 37.3, '수원', ''];
const shelter: Row = ['s', '대피소/A&B', 'shelter', ...center, '수원', ''];
const hospital: Row = ['h', '병원', 'hospital', ...center, '수원', ''];
describe('offline facility map', () => {
  it('keeps the physical center and accepts manual map points using the inverse projection', () => {
    const map = viewport(center, 2000);
    expect(map.screen(center)).toEqual([200, 125]);
    const spot: Coordinates = [127.042, 37.295];
    const restored = map.position(...map.screen(spot));
    expect(restored[0]).toBeCloseTo(spot[0], 10);
    expect(restored[1]).toBeCloseTo(spot[1], 10);
  });
  it('loads only available cells and groups including both sides of a boundary', () => {
    const bounds: Bounds = [126.999, 37.002, 127.001, 37.003];
    const index = { '1015_296': ['places', 'civil'], '1016_296': ['places'] };
    expect(cellFiles(index, bounds, ['shelter', 'water'])).toEqual(['cells/1015_296-civil.json']);
    expect(cellFiles(index, bounds, ['pharmacy'])).toEqual(['cells/1015_296-places.json', 'cells/1016_296-places.json']);
    expect(cellFiles(index, bounds, [])).toEqual([]);
  });
  it('limits, filters and orders by actual straight-line distance', () => {
    const far: Row = ['f', '먼 대피소', 'shelter', 129.032, 35.12, '', ''];
    const results = nearby([far, water, hospital, shelter], center, 500, ['shelter', 'water']);
    expect(results.map(item => item.row[0])).toEqual(['s', 'w']);
    expect(results[1].distance).toBeGreaterThan(0);
    expect(results[1].distance).toBeLessThan(100);
    expect(formatDistance(1599)).toBe('1.6 km');
  });
  it('encodes facility names and converts longitude/latitude to the provider ordering', () => {
    expect(walkingLink([127, 37], shelter)).toBe('https://map.kakao.com/link/by/walk/' +
      encodeURIComponent('출발 위치') + ',37,127/' + encodeURIComponent('대피소/A&B') + ',37.3004,127.0356');
  });
});
