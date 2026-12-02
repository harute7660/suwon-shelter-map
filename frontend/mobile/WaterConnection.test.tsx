import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { FacilityMap } from './FacilityMap';
import { getMapPins } from './mapPins';
import { campus, mapHeight, mapWidth, viewport } from './offline';
import type { Nearby, Row } from './offline';
import { waterViewport } from './WaterConnection';

const origin = campus.point;
const shelter: Row = ['s', '테스트 대피소', 'shelter', origin[0], origin[1] + .004, '', ''];
const linked: Nearby = { row: ['w', '테스트 급수시설', 'water', origin[0], origin[1] + .008, '', ''], distance: 445 };

describe('offline shelter and water map connection', () => {
  it('keeps both labels inside the map when the water facility lies outside the search radius', () => {
    const view = waterViewport(viewport(origin, 500), shelter, linked.row);
    for (const row of [shelter, linked.row]) {
      const [x, y] = view.screen([row[3], row[4]]);
      expect(x).toBeGreaterThanOrEqual(52);
      expect(x).toBeLessThanOrEqual(mapWidth - 52);
      expect(y).toBeGreaterThanOrEqual(36);
      expect(y).toBeLessThanOrEqual(mapHeight - 36);
    }
    expect(view.screen(origin)).toEqual([mapWidth / 2, mapHeight / 2]);
  });

  it('reuses the base map projection when linking or clearing a water facility already in view', () => {
    const base = viewport(origin, 2000);
    expect(waterViewport(base, shelter, linked.row)).toBe(base);
    expect(waterViewport(base)).toBe(base);
  });

  it.each([false, true])('draws exactly one marker per endpoint, including when water filter is off (water listed = %s)', listed => {
    const places: Nearby[] = [{ row: shelter, distance: 444 }];
    if (listed) places.push(linked);
    const html = renderToStaticMarkup(<FacilityMap center={origin} radius={500} shapes={[]} streets={null}
      mapPins={getMapPins(places, shelter[0])} selected={shelter[0]} linkedWater={linked} picking={false}
      onPick={() => {}} onSelect={() => {}}/>);
    expect(html.match(/class="water-endpoint"/g)).toHaveLength(2);
    expect(html).not.toContain('class="map-pin"');
    expect(html).toContain('직선 445 m');
    expect(html).toContain('연결 급수시설 테스트 급수시설');
  });

  it('keeps separate labels for co-located sites when the selected shelter is outside the nearest 24', () => {
    const places: Nearby[] = Array.from({ length: 24 }, (_, n) => ({
      row: [String(n), '다른 시설', 'shelter', ...origin, '', ''], distance: 0,
    }));
    places.push({ row: shelter, distance: 444 });
    const sameLocation: Nearby = { row: [...linked.row], distance: 0 };
    sameLocation.row[3] = shelter[3]; sameLocation.row[4] = shelter[4];
    const html = renderToStaticMarkup(<FacilityMap center={origin} radius={500} shapes={[]} streets={null}
      mapPins={getMapPins(places, shelter[0])} selected={shelter[0]} linkedWater={sameLocation} picking={false}
      onPick={() => {}} onSelect={() => {}}/>);
    expect(html.match(/class="map-pin"/g)).toHaveLength(24);
    expect(html).toContain('<text x="-28">대피소</text>');
    expect(html).toContain('<text x="28">급수</text>');
    expect(html).toContain('직선 0 m');
  });
});
