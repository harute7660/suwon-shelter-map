import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { MapActions } from './MapActions';

it('allows retrying a failed dataset while another dataset is still loading', () => {
  const html = renderToStaticMarkup(<MapActions sunlight={null} locationLabel="선택한 위치"
    summary="반경 2km · 데이터 확인 필요" resultCount={null} onLegendDock={vi.fn()} moved={false} listOpen={false} routeCount={0}
    failed={['급수시설']} loading onRetry={vi.fn()} onSearchHere={vi.fn()} onToggleList={vi.fn()}
    onShowRoutes={vi.fn()} onClearRoutes={vi.fn()} />);
  expect(html).toContain('급수시설 조회 실패');
  expect(html).toContain('다시 시도');
  expect(html).not.toContain('disabled');
  expect(html).not.toContain('0곳');
});
