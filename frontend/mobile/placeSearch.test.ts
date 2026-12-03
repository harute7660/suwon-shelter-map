import { afterEach, expect, it, vi } from 'vitest';
import { asset, campus } from './offline';
import type { Row } from './offline';
import { matchingPlaces } from './placeSearch';

vi.mock('./offline', async original => ({ ...await original<typeof import('./offline')>(), asset: vi.fn() }));
afterEach(() => vi.resetAllMocks());

it('combines name and road-address terms and returns the location from its stored row', async () => {
  const row: Row = ['s1', '중앙아파트', 'shelter', 127.03, 37.30, '수원시 창룡대로 24', ''];
  vi.mocked(asset).mockImplementation(async file => {
    if (file === 'search/files.json') return ['cells/1016_298-civil.json'];
    if (file.startsWith('search/')) return { 중앙: [0], 창룡: [0], 없는: [0] };
    return [row];
  });
  const options = await matchingPlaces('중앙 창룡', campus.point, new AbortController().signal);
  expect(options).toMatchObject([{ name: row[1], address: row[5], point: [row[3], row[4]] }]);
  expect(await matchingPlaces('중앙 없는', campus.point, new AbortController().signal)).toEqual([]);
});

it('offers the campus as an origin without presenting it as a shelter', async () => {
  vi.mocked(asset).mockImplementation(async file => file === 'search/files.json' ? [] : {});
  expect(await matchingPlaces('경기대학교', campus.point, new AbortController().signal)).toMatchObject([
    { kind: '대학교', name: '경기대학교 수원캠퍼스', point: campus.point },
  ]);
  expect(await matchingPlaces('경기도', campus.point, new AbortController().signal)).toEqual([]);
});
