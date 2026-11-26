import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { DistributionPanel } from './DistributionPanel';
import type { DistributionModel } from './useDistribution';
import type { RegionFeature } from './types';
import { createRegionColorScale, regionPalette } from './palette';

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

it.each([false, true])('shares the map gradient and row colors with the count sidebar (night=%s)', night => {
  const value = model(); value.threeD = true;
  value.collection.features = [10, 20, 30, 40, 50].map((count, index) => ({ ...dong, properties: {
    ...dong.properties, code: String(index), name: `지역 ${index}`, counts: { ...dong.properties.counts, water: count },
  } }));
  const html = renderToStaticMarkup(<DistributionPanel model={value} onExplore={vi.fn()} night={night} />);
  const scale = createRegionColorScale([10, 20, 30, 40, 50], night);
  expect(html).toContain(`--distribution-gradient:${scale.gradient}`);
  const swatches = Array.from(html.matchAll(/class="distribution-swatch"[^>]*background-color:([^";]+)/g), match => match[1]);
  const bars = Array.from(html.matchAll(/class="distribution-bar"><i style="[^"]*background-color:([^";]+)/g), match => match[1]);
  const sortedColors = [...regionPalette(night).stops].reverse();
  expect(swatches).toEqual(sortedColors);
  expect(bars).toEqual(sortedColors);
  expect(html).toContain('파랑은 낮음 · 금색은 높음');
  expect(html).toContain('높이 3배 강조 · 실제 시설 수에 비례');
  expect(html).not.toContain('진할수록');
  expect(html.includes('야간 색상')).toBe(night);
});

it('keeps zero-percent swatches distinct from missing data and explains ratio heights', () => {
  const value = model(); value.metric = 'water_access'; value.category = 'shelter'; value.threeD = true;
  value.collection.features = [
    { ...dong, properties: { ...dong.properties, code: 'zero', water_access: { total_shelters: 4, nearby_shelters: 0 } } },
    { ...dong, properties: { ...dong.properties, code: 'unknown', water_access: undefined } },
  ];
  const html = renderToStaticMarkup(<DistributionPanel model={value} onExplore={vi.fn()} />);
  const swatches = Array.from(html.matchAll(/class="distribution-swatch"[^>]*background-color:([^";]+)/g), match => match[1]);
  expect(swatches).toEqual([regionPalette().low, regionPalette().empty]);
  expect(html).toContain('--distribution-gradient:' + createRegionColorScale([0, null], false, 'water_access').gradient);
  expect(html).toContain('0–100% 고정 기준');
  expect(html).toContain('높이 3배 강조 · 0–100% 비율에 비례');
  expect(html).toContain('대피소 없음·집계 없음');
});
