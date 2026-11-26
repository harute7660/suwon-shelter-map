import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { CategoryFilters } from './CategoryFilters';
import type { PoiVisibility } from '../../map/poi';

const pois: PoiVisibility = { fuel: true, convenience: true, supermarket: true, hospital: true, pharmacy: true };
const handlers = { onShelters: vi.fn(), onWater: vi.fn(), onPoi: vi.fn(), onDirections: vi.fn() };

function render(visible = pois) {
  return renderToStaticMarkup(<CategoryFilters shelters water pois={visible} {...handlers} />);
}

function group(html: string, name: string) {
  return html.split(`role="group" aria-label="${name}">`)[1]?.split('class="category-group ')[0]
    .split('class="category-directions"')[0] ?? '';
}

it('places hospitals and pharmacies only in medical, preserving daily and survival groups', () => {
  const html = render();
  expect([...html.matchAll(/role="group" aria-label="([^"]+)"/g)].map(match => match[1]))
    .toEqual(['생존', '생활', '의료']);
  const labels = (name: string) => [...group(html, name).matchAll(/type="checkbox" aria-label="([^"]+)"/g)]
    .map(match => match[1]);
  expect(labels('생존')).toEqual(['대피소', '비상급수시설', '주유소']);
  expect(labels('생활')).toEqual(['편의점', '마트']);
  expect(labels('의료')).toEqual(['병원', '약국']);
  expect(html).toContain('7개 선택');
});

it('renders hospital unchecked without clearing pharmacy or the walking route action', () => {
  const html = render({ ...pois, hospital: false });
  const medical = group(html, '의료');
  expect(medical).toMatch(/type="checkbox" aria-label="병원"\s*\/>/);
  expect(medical).toMatch(/type="checkbox" aria-label="약국" checked=""/);
  expect(html).toContain('6개 선택');
  expect(html).toContain('도보 길찾기');
});
