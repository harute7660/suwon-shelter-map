import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { WalkingRouteDialog } from './WalkingRouteDialog';

const point = { longitude: 127.0358, latitude: 37.3005 };
const destination = { id: 'chosen', name: 'TEST CHOSEN', address: 'TEST ADDRESS', location: point };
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
