import type { Point } from '../shared/types';
import type { MapPoi, PoiCategory } from './poi';

const kinds: Record<PoiCategory, string> = { convenience: '편의점', supermarket: '마트', fuel: '주유소', pharmacy: '약국', hospital: '병원·의원' };
type PublicPoi = {
  id: string; name: string; category: PoiCategory; address: string;
  location: Point; position_note?: string | null; subcategory?: string | null;
};
type PublicPoiDataset = {
  meta: { status: string; data_date: string; source_url: string; message?: string };
  items: PublicPoi[];
};

// Query the bundled catalog on the local server, without provider keys or tile POIs.
export async function loadNearbyPois(origin: Point, radiusM: number, signal: AbortSignal): Promise<MapPoi[]> {
  if (!Number.isFinite(radiusM) || radiusM < 1 || radiusM > 5000 ||
    !Number.isFinite(origin.latitude) || !Number.isFinite(origin.longitude) ||
    origin.latitude < 32 || origin.latitude > 40 || origin.longitude < 124 || origin.longitude > 132) {
    throw new Error('지원 범위 밖의 위치입니다.');
  }
  const params = new URLSearchParams({ longitude: String(origin.longitude), latitude: String(origin.latitude), radius_m: String(radiusM) });
  const response = await fetch(`/api/pois?${params}`, { signal: AbortSignal.any([signal, AbortSignal.timeout(20_000)]) });
  if (!response.ok) throw new Error(`주변 시설 조회 실패 (${response.status})`);
  const data = await response.json() as PublicPoiDataset;
  if (data.meta?.status !== 'ready' || !Array.isArray(data.items)) throw new Error('상가정보가 아직 준비되지 않았습니다.');
  signal.throwIfAborted();
  return data.items.map(item => {
    if (!item.id || !item.name || !Object.hasOwn(kinds, item.category) ||
      !Number.isFinite(item.location?.longitude) || !Number.isFinite(item.location?.latitude) ||
      item.location.longitude < 124 || item.location.longitude > 132 ||
      item.location.latitude < 32 || item.location.latitude > 40) throw new Error('시설 위치 정보를 확인하지 못했습니다.');
    return { id: item.id, name: item.name, kind: kinds[item.category], category: item.category,
      location: item.location, address: item.address, positionNote: item.position_note || undefined,
      dataDate: data.meta.data_date, sourceUrl: data.meta.source_url,
      ...(item.category === 'hospital' && typeof item.subcategory === 'string' && item.subcategory.trim()
        ? { subcategory: item.subcategory.trim() } : {}) };
  });
}
