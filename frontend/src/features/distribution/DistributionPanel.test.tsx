import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { DistributionPanel } from './DistributionPanel';
import type { DistributionModel } from './useDistribution';
import type { RegionFeature } from './types';

const dong: RegionFeature = { type: 'Feature', geometry: { type: 'Polygon', coordinates: [] }, properties: {
  code: '4111166000', name: '연무동', parent_code: '41111', parent_name: '수원시 장안구', province: '경기도', area_km2: 8,
  counts: { shelter: 4, water: 2, fuel: 1, convenience: 8, supermarket: 3, pharmacy: 2, hospital: 3 }, center: [127.03, 37.3],
} };
function model(): DistributionModel {
  return { index: null, collection: { type: 'FeatureCollection', features: [dong] }, parent: { ...dong, properties: { ...dong.properties, code: '41111', name: '수원시 장안구' } },
    selected: dong, category: 'water', metric: 'count', threeD: false, province: '경기도', provinces: ['경기도'], query: '', setQuery: vi.fn(), loading: false, error: null, meta: null,
    onSelect: vi.fn(), onBack: vi.fn(), retry: vi.fn(), setProvince: vi.fn(), setCategory: vi.fn(), setMetric: vi.fn(), setThreeD: vi.fn() };
}
it('labels the drilldown as a 2km vicinity, never all facilities in the selected dong', () => {
  const html = renderToStaticMarkup(<DistributionPanel model={model()} onExplore={vi.fn()} />);
  expect(html).toContain('동 중심 주변 2km 보기');
  expect(html).toContain('연무동');
  expect(html).toContain('안전도나 현재 개방 여부를 뜻하지 않습니다');
  expect(html).toContain('1km²당 시설 수');
});
it('shows load failure and retry rather than a false zero-facility result', () => {
  const value = model(); value.selected = null; value.error = '지역 데이터 조회 실패'; value.collection.features = [];
  const html = renderToStaticMarkup(<DistributionPanel model={value} onExplore={vi.fn()} />);
  expect(html).toContain('지역 데이터 조회 실패');
  expect(html).toContain('다시 시도');
  expect(html).not.toContain('0곳 집계');
});
