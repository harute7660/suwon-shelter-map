import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { DistributionPanel } from './DistributionPanel';
import type { DistributionModel } from './useDistribution';
import type { RegionFeature } from './types';

const dong: RegionFeature = { type: 'Feature', geometry: { type: 'Polygon', coordinates: [] }, properties: {
  code: '4111166000', name: '연무동', parent_code: '41111', parent_name: '수원시 장안구', province: '경기도', area_km2: 8,
  counts: { shelter: 4, water: 2, fuel: 1, convenience: 8, supermarket: 3, pharmacy: 2, hospital: 3 }, center: [127.03, 37.3],
  water_access: { total_shelters: 4, nearby_shelters: 3 },
} };
function model(): DistributionModel {
  return { index: null, collection: { type: 'FeatureCollection', features: [dong] }, parent: { ...dong, properties: { ...dong.properties, code: '41111', name: '수원시 장안구' } },
    selected: dong, category: 'water', metric: 'count', threeD: false, province: '경기도', provinces: ['경기도'], query: '', setQuery: vi.fn(), loading: false, error: null, meta: null,
    waterDetail: false, waterShelters: null, waterLoading: false, waterError: null, selectedWaterShelterId: null, onSelectWaterShelter: vi.fn(), onClearWaterShelter: vi.fn(), clearSelected: vi.fn(),
    onSelect: vi.fn(), onBack: vi.fn(), retry: vi.fn(), setProvince: vi.fn(), setCategory: vi.fn(), setMetric: vi.fn(), setThreeD: vi.fn() };
}
it('labels the drilldown as a 2km vicinity, never all facilities in the selected dong', () => {
  const html = renderToStaticMarkup(<DistributionPanel model={model()} onExplore={vi.fn()} />);
  expect(html).toContain('동 중심 주변 2km 보기');
  expect(html).toContain('연무동');
  expect(html).toContain('안전도나 현재 개방 여부를 뜻하지 않습니다');
  expect(html).not.toContain('1km²당 시설 수');
  expect(html).toContain('급수시설 가까운 대피소');
});
it('shows a numerator and denominator with percentage and keeps errors distinct from no matches', () => {
  const value = model(); value.category = 'shelter'; value.metric = 'water_access'; value.waterDetail = true;
  value.waterError = '대피소 목록 조회 실패';
  const html = renderToStaticMarkup(<DistributionPanel model={value} onExplore={vi.fn()} />);
  expect(html).toContain('75%');
  expect(html).toContain('4곳 중 3곳');
  expect(html).toContain('직선 500m');
  expect(html).toContain('대피소 목록 조회 실패');
  expect(html).not.toContain('조건에 맞는 등록 대피소가 없습니다');
  expect(html).not.toContain('동 중심 주변 2km 보기');
});
it('shows load failure and retry rather than a false zero-facility result', () => {
  const value = model(); value.selected = null; value.error = '지역 데이터 조회 실패'; value.collection.features = [];
  const html = renderToStaticMarkup(<DistributionPanel model={value} onExplore={vi.fn()} />);
  expect(html).toContain('지역 데이터 조회 실패');
  expect(html).toContain('다시 시도');
  expect(html).not.toContain('0곳 집계');
});
