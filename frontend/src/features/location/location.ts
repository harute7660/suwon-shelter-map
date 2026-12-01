import type { Point, Shelter } from '../../shared/types';
import type { components } from '../../shared/api.generated';
import { distanceMeters } from '../../shared/geo';

export type LocationChoice = { point: Point; name: string; address: string; source: 'gps' | 'search' | 'map'; accuracy?: number; regionCenter?: true };
export type SearchArea = { province: string; district: string; center: Point; west: number; south: number; east: number; north: number };
export type PlaceOption = components['schemas']['Place'];
export type NearbyShelter = Shelter & { distanceM: number; rank: number };
export const SEARCH_LIMIT = 50;
export const SEOUL: Point = { longitude: 126.978, latitude: 37.5665 };

export function addressArea(address: string) {
  const parts = address.trim().split(/\s+/u);
  const province = parts[0] ?? '';
  let district = /[시군구]$/u.test(parts[1] ?? '') ? parts[1] : '전체';
  if (district.endsWith('시') && parts[2]?.endsWith('구')) district += ` ${parts[2]}`;
  return { province, district };
}

export function buildSearchAreas(shelters: Shelter[]): SearchArea[] {
  const groups = new Map<string, SearchArea>();
  for (const shelter of shelters) {
    const { province, district } = addressArea(shelter.address);
    if (!/(?:시|도)$/u.test(province)) continue;
    const key = `${province}|${district}`, { longitude: x, latitude: y } = shelter.location;
    const previous = groups.get(key);
    if (previous) {
      previous.west = Math.min(previous.west, x); previous.east = Math.max(previous.east, x);
      previous.south = Math.min(previous.south, y); previous.north = Math.max(previous.north, y);
    } else groups.set(key, { province, district, center: shelter.location, west: x, east: x, south: y, north: y });
  }
  return [...groups.values()].map(area => ({ ...area,
    center: { longitude: (area.west + area.east) / 2, latitude: (area.south + area.north) / 2 },
    west: Math.max(124, area.west - .025), east: Math.min(132.3, area.east + .025),
    south: Math.max(32.5, area.south - .025), north: Math.min(39, area.north + .025),
  })).sort((a, b) => `${a.province} ${a.district}`.localeCompare(`${b.province} ${b.district}`, 'ko'));
}

export function searchBounds(areas: SearchArea[], province: string, district: string) {
  const matches = areas.filter(a => (!province || a.province === province) && (!district || a.district === district));
  if (!province || !matches.length) return { west: 124, south: 32.5, east: 132.3, north: 39 };
  return { west: Math.min(...matches.map(a => a.west)), south: Math.min(...matches.map(a => a.south)),
    east: Math.max(...matches.map(a => a.east)), north: Math.max(...matches.map(a => a.north)) };
}

export function localPlaceSearch(shelters: Shelter[], province: string, district: string, query: string): PlaceOption[] {
  const terms = query.trim().toLocaleLowerCase().split(/\s+/u).filter(Boolean);
  if (!terms.length) return [];
  return shelters.filter(s => {
    const parsed = addressArea(s.address);
    return (!province || parsed.province === province) && (!district || parsed.district === district)
      && terms.every(term => `${s.name} ${s.address}`.toLocaleLowerCase().includes(term));
  }).slice(0, 8).map(s => ({ ...s, kind: '등록 대피시설 건물' }));
}

export function nearbyShelters(shelters: Shelter[], point: Point | null, radiusM: number) {
  if (!point) return { total: 0, items: [] as NearbyShelter[] };
  const nearby = shelters.map(s => ({ ...s, distanceM: distanceMeters(point, s.location) }))
    .filter(s => s.distanceM <= radiusM).sort((a, b) => a.distanceM - b.distanceM || a.id.localeCompare(b.id));
  return { total: nearby.length, items: nearby.slice(0, SEARCH_LIMIT).map((s, i) => ({ ...s, rank: i + 1 })) };
}

export function isSupportedLocation(point: Point) {
  return Number.isFinite(point.longitude) && Number.isFinite(point.latitude)
    && point.longitude >= 124 && point.longitude <= 132.3 && point.latitude >= 32.5 && point.latitude <= 39;
}

export function deviceLocation(geolocation: Pick<Geolocation, 'getCurrentPosition'> | undefined): Promise<LocationChoice> {
  if (!geolocation) return Promise.reject(new Error('이 브라우저에서는 위치를 확인할 수 없습니다. 건물·장소를 검색하거나 지도에서 선택해 주세요.'));
  return new Promise((resolve, reject) => geolocation.getCurrentPosition(position => {
    const point = { longitude: position.coords.longitude, latitude: position.coords.latitude };
    if (!isSupportedLocation(point)) { reject(new Error('대한민국 주변 위치를 확인하지 못했습니다. 건물·장소를 검색하거나 지도에서 선택해 주세요.')); return; }
    resolve({ point, name: '내 현재 위치', address: `기기 위치 · 오차 약 ${Math.round(position.coords.accuracy).toLocaleString()}m`, source: 'gps', accuracy: position.coords.accuracy });
  }, error => reject(new Error(error.code === 1 ? '위치 권한이 허용되지 않았습니다. 아래에서 건물·장소를 검색해 주세요.'
    : error.code === 3 ? '위치 확인 시간이 초과됐습니다. 다시 시도하거나 직접 선택해 주세요.'
      : '현재 위치를 확인하지 못했습니다. 아래에서 건물·장소를 검색해 주세요.')),
  { timeout: 8000, maximumAge: 60000, enableHighAccuracy: true }));
}

export const formatDistance = (meters: number) => meters < 1000 ? `${Math.round(meters)}m` : `${(meters / 1000).toFixed(1)}km`;
