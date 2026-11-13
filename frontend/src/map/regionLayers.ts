import type { Map, GeoJSONSource } from 'maplibre-gl';
import type { FeatureCollection, Point } from 'geojson';
import type { RegionMapState } from '../features/distribution/types';
import { CATEGORY_OPTIONS, collectionBounds, formatRegionValue, regionValue } from '../features/distribution/distribution';

const SOURCE = 'administrative-regions';
const LABEL_SOURCE = 'administrative-region-labels';
export const REGION_HIT_LAYERS = ['region-area', 'region-columns', 'region-labels'];
const REGION_LAYERS = [...REGION_HIT_LAYERS, 'region-boundaries', 'region-selection'];
const NEARBY_LAYERS = ['range-fill', 'range-outline', 'shelter-clusters', 'shelter-pins',
  'resource-clusters', 'resource-points', 'resource-names',
  'walking-route-halo', 'walking-route-lines', 'walking-route-ends', 'walking-route-numbers'];
const empty: FeatureCollection = { type: 'FeatureCollection', features: [] };

export function addRegionLayers(map: Map) {
  map.addSource(SOURCE, { type: 'geojson', data: empty, promoteId: 'code',
    attribution: '경계 © <a href="https://github.com/vuski/admdongkor" target="_blank" rel="noreferrer">SGIS · vuski/admdongkor</a> (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>), 경계 단순화·시설 집계' });
  map.addSource(LABEL_SOURCE, { type: 'geojson', data: empty });
  map.addLayer({ id: 'region-area', type: 'fill', source: SOURCE, layout: { visibility: 'none' },
    paint: { 'fill-color': ['get', 'color'], 'fill-opacity': .52 } });
  map.addLayer({ id: 'region-columns', type: 'fill-extrusion', source: SOURCE, layout: { visibility: 'none' },
    paint: { 'fill-extrusion-color': ['get', 'color'], 'fill-extrusion-height': ['get', 'height'],
      'fill-extrusion-base': 0, 'fill-extrusion-opacity': .82, 'fill-extrusion-vertical-gradient': true } });
  map.addLayer({ id: 'region-boundaries', type: 'line', source: SOURCE, layout: { visibility: 'none' },
    paint: { 'line-color': '#ffffff', 'line-opacity': .9, 'line-width': 1.2 } });
  map.addLayer({ id: 'region-selection', type: 'line', source: SOURCE, layout: { visibility: 'none' },
    filter: ['==', ['get', 'code'], ''], paint: { 'line-color': '#162f2a', 'line-width': 3 } });
  map.addLayer({ id: 'region-labels', type: 'symbol', source: LABEL_SOURCE, layout: { visibility: 'none',
    'text-field': ['get', 'label'], 'text-font': ['Noto Sans Regular'], 'text-size': 12,
    'text-line-height': 1.4, 'text-max-width': 9, 'text-padding': 9,
    'symbol-sort-key': ['get', 'priority'], 'text-allow-overlap': false,
  }, paint: { 'text-color': '#173c32', 'text-halo-color': '#ffffff', 'text-halo-width': 2 } });
}

/** Linear scale across the whole selected province/district, never the current viewport. */
export function regionRenderData(state: RegionMapState) {
  const features = state.collection?.features ?? [];
  const values = features.map(f => regionValue(f, state.category, state.metric));
  const max = Math.max(0, ...values.filter((v): v is number => v !== null));
  const baseColor = CATEGORY_OPTIONS.find(c => c.id === state.category)?.color ?? '#285f53';
  const bounds = collectionBounds(features);
  const maxHeight = bounds ? Math.max(180, Math.min(3500, (bounds[3] - bounds[1]) * 111320 * .07)) : 500;
  const labels: FeatureCollection<Point> = { type: 'FeatureCollection', features: [] };
  const areas: FeatureCollection = { type: 'FeatureCollection', features: features.map((f, i) => {
    const value = values[i];
    const ratio = value !== null && max > 0 ? value / max : 0;
    const color = value === null || value === 0 ? '#c4cbd0' : tintColor(baseColor, .22 + ratio * .78);
    labels.features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: f.properties.center },
      properties: { code: f.properties.code, label: `${f.properties.name}\n${formatRegionValue(value, state.metric)}`,
        priority: -(value ?? 0) } });
    return { ...f, properties: { code: f.properties.code, color,
      height: ratio * maxHeight, value } };
  }) };
  return { areas, labels };
}

function tintColor(hex: string, amount: number) {
  const channels = [1, 3, 5].map(start => Math.round(255 + (parseInt(hex.slice(start, start + 2), 16) - 255) * amount));
  return `rgb(${channels.join(',')})`;
}

export function updateRegionLayers(map: Map, state: RegionMapState | null) {
  if (!map.getSource(SOURCE)) return;
  for (const id of NEARBY_LAYERS) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', state ? 'none' : 'visible');
  for (const id of REGION_LAYERS) map.setLayoutProperty(id, 'visibility', state ? 'visible' : 'none');
  if (!state) {
    (map.getSource(SOURCE) as GeoJSONSource).setData(empty);
    (map.getSource(LABEL_SOURCE) as GeoJSONSource).setData(empty);
    return;
  }
  const { areas, labels } = regionRenderData(state);
  (map.getSource(SOURCE) as GeoJSONSource).setData(areas);
  (map.getSource(LABEL_SOURCE) as GeoJSONSource).setData(labels);
  map.setLayoutProperty('region-columns', 'visibility', state.threeD ? 'visible' : 'none');
  map.setPaintProperty('region-area', 'fill-opacity', state.threeD ? .15 : .62);
  map.setFilter('region-selection', ['==', ['get', 'code'], state.selectedCode ?? '']);
}

export function fitRegion(map: Map, state: RegionMapState) {
  const bounds = collectionBounds(state.collection?.features ?? []);
  if (!bounds) return;
  const { clientWidth: width, clientHeight: height } = map.getContainer();
  const controlsHeight = map.getContainer().closest('.map-stage')
    ?.querySelector<HTMLElement>('.distribution-controls')?.offsetHeight ?? 250;
  map.fitBounds([[bounds[0], bounds[1]], [bounds[2], bounds[3]]], {
    maxZoom: 13.5, duration: 650, absolutePadding: true, pitch: state.threeD ? 45 : 0, bearing: 0,
    padding: width >= 960 ? { left: 390, right: 65, top: 60, bottom: 60 }
      : { left: 25, right: 45, top: Math.min(controlsHeight + 30, height * .47), bottom: Math.min(115, height * .2) },
  });
}
