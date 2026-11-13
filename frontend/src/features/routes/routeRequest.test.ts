import { afterEach, expect, it, vi } from 'vitest';
import { requestWalkingRoutes } from './routeRequest';

const origin = { longitude: 127.0358, latitude: 37.3005 };
const result = { destination_id: 'chosen', destination_name: 'TEST CHOSEN', destination_category: 'shelter',
  distance_m: 970, duration_s: 780, path: [origin, { longitude: 127.04, latitude: 37.31 }] };
afterEach(() => vi.unstubAllGlobals());

it('sends selected ID to directions without allowing a client destination coordinate', async () => {
  const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => result });
  vi.stubGlobal('fetch', fetch);
  const signal = new AbortController().signal;
  expect(await requestWalkingRoutes(origin, 'chosen', signal)).toEqual([{
    shelter_id: 'chosen', distance_m: 970, duration_s: 780, path: result.path,
  }]);
  expect(fetch.mock.calls[0][0]).toBe('/api/routes/directions');
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ origin, destination_type: 'shelter', destination_id: 'chosen' });
  expect(fetch.mock.calls[0][1].signal).toBe(signal);
});

it('uses compare with origin only when requesting nearest candidates', async () => {
  const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => [] });
  vi.stubGlobal('fetch', fetch);
  expect(await requestWalkingRoutes(origin, null, new AbortController().signal)).toEqual([]);
  expect(fetch.mock.calls[0][0]).toBe('/api/routes/compare');
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ origin });
});

it('does not display another shelter as the selected destination', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ ...result, destination_id: 'other' }) }));
  await expect(requestWalkingRoutes(origin, 'chosen', new AbortController().signal)).rejects.toThrow('목적지가 다릅니다');
});

it('propagates missing key or upstream failure instead of manufacturing a route', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 503, json: async () => ({ detail: '서비스 준비 중' }) }));
  await expect(requestWalkingRoutes(origin, 'chosen', new AbortController().signal)).rejects.toThrow('서비스 준비 중');
});
