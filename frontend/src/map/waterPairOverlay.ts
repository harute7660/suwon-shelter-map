import { Marker, type Map, type GeoJSONSource } from 'maplibre-gl';
import type { FeatureCollection } from 'geojson';
import type { WaterShelterFeature } from '../features/distribution/types';
import { waterPairBounds, waterPairPadding } from './waterPairGeometry';
import './waterPairOverlay.css';

const SOURCE = 'selected-water-connection';
const LAYERS = ['selected-water-line-halo', 'selected-water-line'];

export function mountWaterPair(map: Map, shelter: WaterShelterFeature, onClose: () => void) {
  const info = shelter.properties, a = shelter.geometry.coordinates as [number, number], b = info.nearest_water_coordinates;
  const samePoint = !!b && a[0] === b[0] && a[1] === b[1];
  const host = map.getContainer().parentElement!;
  const card = document.createElement('section'); card.className = 'water-pair-card';
  card.setAttribute('aria-label', '선택한 대피소와 연결된 급수시설');
  const heading = document.createElement('strong'); heading.textContent = `직선 ${Math.round(info.water_distance_m)}m`;
  const close = document.createElement('button'); close.type = 'button'; close.textContent = '×';
  close.setAttribute('aria-label', '대피소·급수시설 연결 닫기'); close.addEventListener('click', onClose);
  const header = document.createElement('header'); header.append(heading, close); card.append(header);
  for (const [kind, name, address] of [['대피소', info.name, info.address], ['급수시설', info.nearest_water_name, info.nearest_water_address]]) {
    const row = document.createElement('p'); const tag = document.createElement('span'); tag.textContent = kind;
    const title = document.createElement('b'); title.textContent = name; title.title = address;
    row.append(tag, title); card.append(row);
  }
  const note = document.createElement('small');
  note.textContent = b ? `${samePoint ? '동일 좌표에 등록된 두 시설' : '직선 연결 · 보행 경로 아님'} · 이용·음용 여부 확인 필요` : '급수시설 좌표가 없는 이전 데이터입니다.';
  card.append(note); host.append(card);
  const markers: Marker[] = [];
  function marker(point: [number, number], kind: string, name: string, water: boolean) {
    const element = document.createElement('div'); element.className = `water-pair-pin${water ? ' is-water' : ''}`;
    element.setAttribute('aria-label', `${kind} · ${name}`);
    const icon = document.createElement('span'); icon.className = 'water-pair-icon';
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', '0 0 24 24');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', water ? 'M12 3C10 7 5 11 5 15a7 7 0 0 0 14 0c0-4-5-8-7-12Z' : 'M3 11 12 3l9 8M5 10v11h5v-7h4v7h5V10');
    path.setAttribute('fill', water ? 'white' : 'none'); path.setAttribute('stroke', 'white'); path.setAttribute('stroke-width', '2');
    svg.append(path); icon.append(svg);
    const label = document.createElement('span'); label.className = 'water-pair-label'; label.textContent = `${kind} · ${name}`;
    element.append(icon, label);
    markers.push(new Marker({ element, anchor: 'bottom', offset: samePoint ? [water ? 18 : -18, 0] : [0, 0] }).setLngLat(point).addTo(map));
  }
  marker(a, '대피소', info.name, false);
  if (b) marker(b, '급수시설', info.nearest_water_name, true);
  const data: FeatureCollection = { type: 'FeatureCollection', features: b ? [{ type: 'Feature', properties: {},
    geometry: { type: 'LineString', coordinates: [a, b] } }] : [] };
  function draw() {
    if (!map.getSource('administrative-regions')) return;
    const source = map.getSource(SOURCE) as GeoJSONSource | undefined;
    if (source) source.setData(data);
    else {
      map.addSource(SOURCE, { type: 'geojson', data });
      map.addLayer({ id: LAYERS[0], source: SOURCE, type: 'line', paint: { 'line-color': '#ffffff', 'line-width': 6 } });
      map.addLayer({ id: LAYERS[1], source: SOURCE, type: 'line', paint: { 'line-color': '#2376b5', 'line-width': 3, 'line-dasharray': [2, 2] } });
    }
  }
  let frame = 0, disposed = false;
  function fit() {
    if (disposed) return;
    const container = map.getContainer(), rect = container.getBoundingClientRect(), stage = container.closest('.map-stage');
    const controls = stage?.querySelector('.distribution-controls')?.getBoundingClientRect();
    const results = stage?.querySelector('.distribution-results')?.getBoundingClientRect();
    const mobile = rect.width < 960;
    card.style.bottom = mobile ? `${Math.max(60, rect.bottom - (results?.top ?? rect.bottom) + 8)}px` : '42px';
    const padding = waterPairPadding(rect.width, rect.height, (controls?.bottom ?? rect.top) - rect.top,
      mobile ? (results?.top ?? rect.bottom) - rect.top : rect.height, card.getBoundingClientRect().top - rect.top,
      (controls?.right ?? rect.left) - rect.left);
    map.fitBounds(waterPairBounds(shelter), { padding, absolutePadding: true, maxZoom: 17.5, pitch: 0, bearing: 0, duration: 500 });
  }
  function schedule() { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => { frame = requestAnimationFrame(fit); }); }
  function restore() { draw(); schedule(); }
  draw(); schedule(); map.on('style.load', restore); map.on('resize', schedule);
  const observer = new ResizeObserver(schedule); observer.observe(card);
  const stage = map.getContainer().closest('.map-stage');
  for (const element of stage?.querySelectorAll('.distribution-controls, .distribution-results') ?? []) observer.observe(element);
  return { remove() {
    if (disposed) return;
    disposed = true; cancelAnimationFrame(frame); observer.disconnect(); map.off('style.load', restore); map.off('resize', schedule);
    markers.forEach(item => item.remove()); close.removeEventListener('click', onClose); card.remove();
    for (const id of [...LAYERS].reverse()) if (map.getLayer(id)) map.removeLayer(id);
    if (map.getSource(SOURCE)) map.removeSource(SOURCE);
  } };
}
