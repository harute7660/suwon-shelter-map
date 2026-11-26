import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { WalkingRouteDialog } from './WalkingRouteDialog';

const point = { longitude: 127.0358, latitude: 37.3005 };
const destination = { id: 'chosen', kind: 'shelter' as const, name: 'TEST CHOSEN', address: 'TEST ADDRESS', location: point };
const props = { origin: { point, name: 'TEST ORIGIN', address: '', source: 'map' as const }, destination,
  candidates: [destination], locating: false, locationError: '', onLocate: vi.fn(), onPickOrigin: vi.fn(), onSelect: vi.fn(), onClose: vi.fn(),
  shelters: [destination], busy: false, error: null, completed: false, selectedRouteId: null, onFind: vi.fn(), onCompare: vi.fn(), onSelectRoute: vi.fn() };

it('shows returned walking metrics and map action in the existing dialog', () => {
  const html = renderToStaticMarkup(<WalkingRouteDialog {...props} completed routes={[{
    shelter_id: 'chosen', distance_m: 970, duration_s: 780, path: [point, { longitude: 127.04, latitude: 37.31 }],
  }]} />);
  expect(html).toContain('970m'); expect(html).toContain('약 13분');
  expect(html).toContain('지도에서 경로 보기'); expect(html).not.toContain('연동 대기');
});

it('joins comparison names by server ID even outside the visible candidate list', () => {
  const html = renderToStaticMarkup(<WalkingRouteDialog {...props} destination={null} candidates={[]}
    shelters={[{ ...destination, name: 'TEST ONLY <script>' }]} completed routes={[
      { shelter_id: 'chosen', distance_m: 840, duration_s: 660, path: [point, point] },
      { shelter_id: 'other', distance_m: 900, duration_s: 720, path: [point, point] },
    ]} />);
  expect(html).toContain('TEST ONLY &lt;script&gt;');
  expect(html).toContain('840m'); expect(html).toContain('약 11분');
  expect(html).toContain('900m'); expect(html).toContain('약 12분');
  expect(html).toContain('주변 대피소 도보 비교 결과');
});

it('does not use another destination metrics and keeps failure explicit', () => {
  const html = renderToStaticMarkup(<WalkingRouteDialog {...props} error="서비스 준비 중" routes={[]} />);
  expect(html).toContain('조회 실패'); expect(html).toContain('role="alert"');
  expect(html).not.toContain('지도에서 경로 보기');
  const unrelated = renderToStaticMarkup(<WalkingRouteDialog {...props} routes={[{
    shelter_id: 'other', distance_m: 123, duration_s: 420, path: [point, point],
  }]} />);
  expect(unrelated).not.toContain('123m'); expect(unrelated).toContain('결과 선택');
});

it('disables route requests without an origin and while a request is pending', () => {
  for (const overrides of [{ origin: null }, { busy: true }]) {
    const html = renderToStaticMarkup(<WalkingRouteDialog {...props} {...overrides} routes={[]} />);
    expect(html).toMatch(/class="route-ui-submit" disabled=""/);
    expect(html).toMatch(/disabled=""[^>]*>주변 대피소 3곳 비교/);
  }
});

it('labels a water facility destination and keeps the availability caveat', () => {
  const water = { ...destination, id: 'w-1', kind: 'water' as const, name: 'TEST WATER' };
  const html = renderToStaticMarkup(<WalkingRouteDialog {...props} destination={water} candidates={[water]} routes={[]} />);
  expect(html).toContain('출발지에서 급수시설까지');
  expect(html).toContain('선택한 급수시설 경로 확인');
  expect(html).toContain('음용 가능 여부와 운영 상태는 현장 확인');
  expect(html).not.toContain('선택한 대피소 경로');
});

it('falls back to shelter wording when nothing is selected', () => {
  const html = renderToStaticMarkup(<WalkingRouteDialog {...props} destination={null} candidates={[]} routes={[]} />);
  expect(html).toContain('출발지에서 대피소까지');
  expect(html).toContain('대피소를 선택해 주세요');
});

it('labels a pharmacy destination and says it is not emergency information', () => {
  const pharmacy = { ...destination, id: 'p-1', kind: 'pharmacy' as const, name: 'TEST PHARMACY' };
  const html = renderToStaticMarkup(<WalkingRouteDialog {...props} destination={pharmacy} candidates={[]} routes={[]} />);
  expect(html).toContain('출발지에서 약국까지');
  expect(html).toContain('선택한 약국 경로 확인');
  expect(html).toContain('응급실 운영·진료 시간·영업 여부는 알 수 없습니다');
  expect(html).not.toContain('route-ui-change');
});

it('only shows walking metrics for the selected kind when facility and shelter IDs coincide', () => {
  const water = { ...destination, kind: 'water' as const };
  const result = { shelter_id: water.id, distance_m: 421, duration_s: 322, path: [point, point] };
  const waterRoute = { ...result, destinationKind: 'water' as const };
  expect(renderToStaticMarkup(<WalkingRouteDialog {...props} destination={water} routes={[waterRoute]} />)).toContain('421m');
  expect(renderToStaticMarkup(<WalkingRouteDialog {...props} destination={water} routes={[result]} />)).not.toContain('421m');
});
