import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import type { WalkingRoute } from '../../shared/types';
import { routeGeometry, routeBounds, formatWalkTime } from './routeGeometry';
import { RoutePanel } from './RoutePanel';

const routes: WalkingRoute[] = [
  { shelter_id: 'fixture-b', distance_m: 840, duration_s: 660, path: [{ longitude: 127, latitude: 37 }, { longitude: 127.002, latitude: 37.001 }, { longitude: 127.001, latitude: 37.003 }] },
  { shelter_id: 'fixture-a', distance_m: 900, duration_s: 720, path: [{ longitude: 127, latitude: 37 }, { longitude: 126.999, latitude: 37.004 }] },
];

describe('walking comparison map and cards', () => {
  it('preserves server candidate order, all path bends and longitude/latitude order', () => {
    const features = routeGeometry(routes, null).features;
    expect(features.map(f => f.properties?.id)).toEqual(['fixture-b', 'fixture-b', 'fixture-a', 'fixture-a']);
    expect(features[0].geometry.coordinates).toEqual([[127, 37], [127.002, 37.001], [127.001, 37.003]]);
    expect(features[1].geometry.coordinates).toEqual([127.001, 37.003]);
    expect(features[0].properties?.color).not.toBe(features[2].properties?.color);
  });
  it('dims unselected routes and fits either all paths or one selected path', () => {
    const features = routeGeometry(routes, 'fixture-a').features;
    expect(features[0].properties?.active).toBe(false);
    expect(features[2].properties?.active).toBe(true);
    expect(routeBounds(routes, null)).toEqual([[126.999, 37], [127.002, 37.004]]);
    expect(routeBounds(routes, 'fixture-b')).toEqual([[127, 37], [127.002, 37.003]]);
    expect(routeBounds([], null)).toBeNull();
    expect(routeGeometry([], null).features).toEqual([]);
  });
  it('formats provider durations including longer journeys', () => {
    expect(formatWalkTime(20)).toBe('1분 미만');
    expect(formatWalkTime(61)).toBe('약 2분');
    expect(formatWalkTime(3660)).toBe('약 1시간 1분');
  });
  it('joins names by raw server ID and shows walking metrics, not client candidates', () => {
    const html = renderToStaticMarkup(createElement(RoutePanel, {
      shelters: [{ id: 'fixture-b', name: 'TEST ONLY <script>', address: 'TEST ADDRESS', location: routes[0].path[2] }],
      routes, busy: false, error: null, hasOrigin: true, completed: true, selectedId: null,
      onCompare() {}, onSelect() {}, onClear() {},
    }));
    expect(html).toContain('TEST ONLY &lt;script&gt;');
    expect(html).toContain('약 11분');
    expect(html).toContain('840');
    expect(html).toContain('경로 제공 · TMAP');
  });
});
