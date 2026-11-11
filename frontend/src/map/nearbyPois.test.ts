import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadNearbyPois } from './nearbyPois';
const origin = { longitude: 127.0358, latitude: 37.3005 };
const source = 'https://www.data.go.kr/data/15083033/fileData.do';
const dataset = { meta: { status: 'ready', data_date: '2026-09-30', source_url: source },
  items: [{ id: 'sbiz:1', name: '세븐일레븐 경기드림타워점', category: 'convenience',
    location: origin, address: '광교산로 154-42', position_note: '주소 기준 위치' }] };
afterEach(() => vi.unstubAllGlobals());
describe('bundled public POI lookup', () => {
  it('queries the local radius API and preserves identity, address and coordinate caveat', async () => {
    const fetcher = vi.fn().mockResolvedValue({ ok: true, json: async () => dataset });
    vi.stubGlobal('fetch', fetcher);
    const items = await loadNearbyPois(origin, 2000, new AbortController().signal);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0][0]).toBe('/api/pois?longitude=127.0358&latitude=37.3005&radius_m=2000');
    expect(items[0]).toMatchObject({ id: 'sbiz:1', name: dataset.items[0].name, kind: '편의점',
      address: '광교산로 154-42', positionNote: '주소 기준 위치', dataDate: '2026-09-30', sourceUrl: source });
  });
  it('maps a pharmacy without losing the existing shop or public source details', async () => {
    const pharmacy = { id: 'sbiz:pharmacy', name: '테스트 약국', category: 'pharmacy',
      location: origin, address: '테스트 도로 12', position_note: null };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true,
      json: async () => ({ ...dataset, items: [...dataset.items, pharmacy] }) }));
    const items = await loadNearbyPois(origin, 2000, new AbortController().signal);
    expect(items).toHaveLength(2);
    expect(items[0].category).toBe('convenience');
    expect(items[1]).toEqual({ id: pharmacy.id, name: pharmacy.name, category: 'pharmacy', kind: '약국',
      location: origin, address: pharmacy.address, positionNote: undefined,
      dataDate: '2026-09-30', sourceUrl: source });
  });
  it('maps hospitals and clinics with their source classification while keeping pharmacy records', async () => {
    const hospital = { id: 'sbiz:hospital', name: '테스트 의원', category: 'hospital',
      subcategory: '내과/소아과 의원', location: origin, address: '테스트 도로 24', position_note: null };
    const pharmacy = { ...dataset.items[0], id: 'sbiz:pharmacy', category: 'pharmacy', name: '테스트 약국' };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true,
      json: async () => ({ ...dataset, items: [hospital, pharmacy, ...dataset.items] }) }));
    const items = await loadNearbyPois(origin, 2000, new AbortController().signal);
    expect(items).toHaveLength(3);
    expect(items[0]).toEqual({ id: hospital.id, name: hospital.name, category: 'hospital', kind: '병원·의원',
      location: origin, address: hospital.address, positionNote: undefined, subcategory: hospital.subcategory,
      dataDate: '2026-09-30', sourceUrl: source });
    expect(items[1]).toMatchObject({ category: 'pharmacy', kind: '약국' });
    expect(items[2].category).toBe('convenience');
  });
  it('does not treat a failed or unseeded database as an empty area or fall back to tiles', async () => {
    const fetcher = vi.fn().mockResolvedValue({ ok: false, status: 503 }); vi.stubGlobal('fetch', fetcher);
    await expect(loadNearbyPois(origin, 2000, new AbortController().signal)).rejects.toThrow('503');
    expect(fetcher).toHaveBeenCalledTimes(1);
    fetcher.mockResolvedValue({ ok: true, json: async () => ({ meta: { status: 'not_loaded' }, items: [] }) });
    await expect(loadNearbyPois(origin, 2000, new AbortController().signal)).rejects.toThrow('준비');
  });
  it('rejects invalid coordinates and radius before requesting', async () => {
    const fetcher = vi.fn(); vi.stubGlobal('fetch', fetcher);
    for (const radius of [0, 5001, NaN]) await expect(loadNearbyPois(origin, radius, new AbortController().signal)).rejects.toThrow();
    await expect(loadNearbyPois({ ...origin, latitude: NaN }, 2000, new AbortController().signal)).rejects.toThrow();
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('keeps valid empty results, rejects malformed locations and discards aborted responses', async () => {
    const fetcher = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ ...dataset, items: [] }) }); vi.stubGlobal('fetch', fetcher);
    await expect(loadNearbyPois(origin, 500, new AbortController().signal)).resolves.toEqual([]);
    fetcher.mockResolvedValue({ ok: true, json: async () => ({ ...dataset, items: [{ ...dataset.items[0], location: { longitude: null, latitude: 37 } }] }) });
    await expect(loadNearbyPois(origin, 500, new AbortController().signal)).rejects.toThrow('위치');
    fetcher.mockResolvedValue({ ok: true, json: async () => dataset });
    const controller = new AbortController(); controller.abort();
    await expect(loadNearbyPois(origin, 500, controller.signal)).rejects.toThrow();
  });
});
