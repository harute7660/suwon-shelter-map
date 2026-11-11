import { expect, it } from 'vitest';
import type { FilterSpecification } from 'maplibre-gl';
import { filterPois, readPoi } from './poi';
const feature = { sourceLayer: 'poi', properties: { class: 'shop', subclass: 'convenience', name: 'CU' },
  geometry: { type: 'Point', coordinates: [127.0006603, 37.3071879] } };
it('reads the actual tile name, category and coordinates', () => {
  expect(readPoi(feature)).toEqual({ name: 'CU', kind: '편의점', category: 'convenience', location: { longitude: 127.0006603, latitude: 37.3071879 } });
  for (const [subclass, kind] of [['supermarket', '마트'], ['fuel', '주유소'], ['pharmacy', '약국'], ['hospital', '병원·의원']]) {
    expect(readPoi({ ...feature, properties: { subclass } })?.kind).toBe(kind);
  }
});
it('does not mistake charging stations or other layers for fuel stations', () => {
  expect(readPoi({ ...feature, properties: { class: 'fuel', subclass: 'charging_station' } })).toBeNull();
  expect(readPoi({ ...feature, sourceLayer: 'building' })).toBeNull();
  expect(readPoi({ ...feature, geometry: { type: 'Point', coordinates: [NaN, 37] } })).toBeNull();
});
it('prefers Korean names and explicitly labels missing names', () => {
  expect(readPoi({ ...feature, properties: { ...feature.properties, 'name:ko': '씨유' } })?.name).toBe('씨유');
  expect(readPoi({ ...feature, properties: { subclass: 'supermarket' } })?.name).toContain('이름 미등록');
});
it('hides basemap pharmacies while preserving the original layer filter and other categories', () => {
  const original: FilterSpecification = ['==', ['get', 'rank'], 1];
  expect(filterPois(original, { convenience: true, supermarket: true, fuel: true, pharmacy: false, hospital: true }))
    .toEqual(['all', original, ['!', ['in', ['get', 'subclass'], ['literal', ['pharmacy']]]]]);
});
it('hides hospital and clinic basemap labels together without hiding dentists', () => {
  expect(filterPois(undefined, { convenience: true, supermarket: true, fuel: true, pharmacy: true, hospital: false }))
    .toEqual(['all', ['literal', true], ['!', ['in', ['get', 'subclass'], ['literal', ['hospital', 'clinic', 'doctors']]]]]);
  expect(readPoi({ ...feature, properties: { subclass: 'clinic', name: '테스트 의원' } }))
    .toMatchObject({ category: 'hospital', kind: '병원·의원' });
  expect(readPoi({ ...feature, properties: { subclass: 'dentist' } })).toBeNull();
});
