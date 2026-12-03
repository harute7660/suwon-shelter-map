import type { Map } from 'maplibre-gl';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import type { WalkingRoute } from '../shared/types';
import { RouteMetricPanels } from './RouteMetricPanels';

const commonPath = [{ longitude: 127, latitude: 37 }, { longitude: 127.001, latitude: 37.001 }];
const routes: WalkingRoute[] = [
  { shelter_id: 'first', path: commonPath, distance_m: 597, duration_s: 512 },
  { shelter_id: 'second', path: commonPath, distance_m: 922, duration_s: 767 },
  { shelter_id: 'third', path: commonPath, distance_m: 1400, duration_s: 1140 },
];

function render(routes: WalkingRoute[], selectedId: string | null = null) {
  return renderToStaticMarkup(<RouteMetricPanels map={{} as Map} routes={routes}
    selectedId={selectedId} night={false} onSelect={vi.fn()} />);
}

it('uses each route’s own walking time and distance even when every endpoint is identical', () => {
  const buttons = render(routes, 'second').match(/<button\b[^>]*>/g) ?? [];
  expect(buttons).toHaveLength(3);
  expect(buttons[0]).toContain('1번 대피소, 도보 597m, 약 9분');
  expect(buttons[1]).toContain('2번 대피소, 도보 922m, 약 13분');
  expect(buttons[2]).toContain('3번 대피소, 도보 1.4km, 약 19분');
  expect(buttons.map(button => button.includes('aria-pressed="true"'))).toEqual([false, true, false]);
});

it('keeps the dialog number when only one comparison result has a drawable path', () => {
  const html = render([{ ...routes[0], path: [] }, routes[1]]);
  expect(html).not.toContain('1번 대피소');
  expect(html).toContain('2번 대피소, 도보 922m, 약 13분');
  expect(render([routes[0]])).toContain('1번 대피소, 도보 597m, 약 9분');
});

it('keeps the separate single-destination flow and cleared routes free of comparison cards', () => {
  for (const destinationKind of ['water', 'shelter', 'pharmacy', 'hospital'] as const) {
    expect(render([{ ...routes[0], destinationKind }])).toBe('');
  }
  expect(render([])).toBe('');
});
