import { expect, it } from 'vitest';
import { collectPoiChoices } from './poiChoices';
import type { MapPoi, PoiVisibility } from './poi';

const visible: PoiVisibility = { convenience: true, supermarket: true, fuel: true, pharmacy: true, hospital: true };
const store: MapPoi = { id: 'one', name: '교내 편의점', kind: '편의점', category: 'convenience',
  address: '광교산로 154-42', location: { longitude: 127.040063, latitude: 37.3002537 } };

it('deduplicates icon and label hits by ID without hiding separate stores at one coordinate', () => {
  const second = { ...store, id: 'two' };
  const items = collectPoiChoices([
    { properties: { id: 'one' } }, { properties: { id: 'two' } }, { properties: { id: 'one' } },
  ], [store, second], visible);
  expect(items).toEqual([store, second]);
});

it('does not offer stale records, hidden categories or malformed hit IDs', () => {
  const fuel: MapPoi = { ...store, id: 'fuel', category: 'fuel', kind: '주유소' };
  expect(collectPoiChoices([
    { properties: { id: 'one' } }, { properties: { id: 'fuel' } },
    { properties: { id: 'stale' } }, { properties: { id: 1 } }, {},
  ], [store, fuel], { ...visible, fuel: false })).toEqual([store]);
});

it('keeps a pharmacy sharing a shop coordinate selectable and removes it when unchecked', () => {
  const pharmacy: MapPoi = { ...store, id: 'pharmacy', name: '테스트 약국', category: 'pharmacy', kind: '약국' };
  const hits = [{ properties: { id: 'pharmacy' } }, { properties: { id: 'one' } },
    { properties: { id: 'pharmacy' } }];
  expect(collectPoiChoices(hits, [store, pharmacy], visible)).toEqual([pharmacy, store]);
  expect(collectPoiChoices(hits, [store, pharmacy], { ...visible, pharmacy: false })).toEqual([store]);
});

it('keeps hospital and pharmacy choices separate and respects independent medical toggles', () => {
  const hospital: MapPoi = { ...store, id: 'hospital', name: '테스트 의원', category: 'hospital', kind: '병원·의원' };
  const pharmacy: MapPoi = { ...store, id: 'pharmacy', name: '테스트 약국', category: 'pharmacy', kind: '약국' };
  const hits = [{ properties: { id: 'hospital' } }, { properties: { id: 'pharmacy' } },
    { properties: { id: 'hospital' } }];
  expect(collectPoiChoices(hits, [hospital, pharmacy], visible)).toEqual([hospital, pharmacy]);
  expect(collectPoiChoices(hits, [hospital, pharmacy], { ...visible, hospital: false })).toEqual([pharmacy]);
  expect(collectPoiChoices(hits, [hospital, pharmacy], { ...visible, pharmacy: false })).toEqual([hospital]);
});
