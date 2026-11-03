import { describe, expect, it } from 'vitest';
import type { Shelter } from '../../shared/types';
import { addressArea, buildSearchAreas, deviceLocation, localPlaceSearch, nearbyShelters, searchBounds, SEOUL } from './location';

const shelter = (id: string, longitude: number, address = '서울특별시 중구 테스트로 1'): Shelter => ({
  id, name: `TEST ONLY 건물 ${id}`, address, location: { longitude, latitude: SEOUL.latitude },
});
describe('nearby shelter selection', () => {
  it('shows no shelters before a location is chosen', () => {
    expect(nearbyShelters([shelter('a', 126.978)], null, 2000)).toEqual({ total: 0, items: [] });
  });
  it('filters by radius, sorts by actual distance and keeps the full count when limiting pins', () => {
    const items = Array.from({ length: 70 }, (_, i) => shelter(String(i), SEOUL.longitude + i * .0001)).reverse();
    items.push(shelter('outside', 129));
    const result = nearbyShelters(items, SEOUL, 2000);
    expect(result.total).toBe(70); expect(result.items).toHaveLength(50);
    expect(result.items[0].id).toBe('0'); expect(result.items[49].rank).toBe(50);
    expect(result.items.every(s => s.distanceM <= 2000)).toBe(true);
    expect(nearbyShelters(items, SEOUL, 100).total).toBeLessThan(result.total);
  });
});
describe('optional region filters', () => {
  const items = [shelter('서울', 126.98), shelter('수원', 127.03, '경기도 수원시 영통구 테스트로 1')];
  it('finds a building without any province or district selection', () => {
    expect(localPlaceSearch(items, '', '', '건물 수원').map(s => s.id)).toEqual(['수원']);
    expect(localPlaceSearch(items, '서울특별시', '', '건물 수원')).toEqual([]);
    expect(searchBounds(buildSearchAreas(items), '', '')).toEqual({ west: 124, south: 32.5, east: 132.3, north: 39 });
  });
  it('retains city and district together and handles Sejong without inventing a district', () => {
    expect(addressArea(items[1].address)).toEqual({ province: '경기도', district: '수원시 영통구' });
    expect(addressArea('세종특별자치시 금남면 테스트로 1').district).toBe('전체');
    const areas = buildSearchAreas(items);
    const bounds = searchBounds(areas, '경기도', '');
    expect(bounds.west).toBeGreaterThan(127); expect(bounds.east).toBeLessThan(127.1);
  });
});
describe('device location fallback', () => {
  it('reports missing device support without inventing a current location', async () => {
    await expect(deviceLocation(undefined)).rejects.toThrow('건물·장소');
  });
  it.each([[1, '권한'], [2, '확인하지 못'], [3, '초과']])('handles geolocation error %s', async (code, message) => {
    const geo = { getCurrentPosition: (_success: PositionCallback, error?: PositionErrorCallback | null) => error?.({ code } as GeolocationPositionError) };
    await expect(deviceLocation(geo)).rejects.toThrow(message);
  });
  it('uses the measured coordinate and accuracy on success', async () => {
    const geo = { getCurrentPosition: (success: PositionCallback) => success({ coords: { longitude: 127, latitude: 37.5, accuracy: 25 } } as GeolocationPosition) };
    expect(await deviceLocation(geo)).toMatchObject({ point: { longitude: 127, latitude: 37.5 }, accuracy: 25, source: 'gps' });
  });
});
