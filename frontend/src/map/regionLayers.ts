import type { Map, GeoJSONSource } from 'maplibre-gl';
import type { FeatureCollection, Point } from 'geojson';
import type { RegionMapState } from '../features/distribution/types';
import { collectionBounds, formatRegionValue, regionValue } from '../features/distribution/distribution';
import { createRegionColorScale, regionPalette } from '../features/distribution/palette';

const SOURCE = 'administrative-regions';
const LABEL_SOURCE = 'administrative-region-labels';
export const REGION_HIT_LAYERS = ['region-area', 'region-columns', 'region-labels'];
const REGION_LAYERS = [...REGION_HIT_LAYERS, 'region-boundary-casing', 'region-boundaries', 'region-selection'];
const NEARBY_LAYERS = ['range-fill', 'range-outline', 'shelter-clusters', 'shelter-pins',
  'resource-clusters', 'resource-points', 'resource-names',
  'walking-route-halo', 'walking-route-lines', 'walking-route-ends', 'walking-route-numbers'];
const empty: FeatureCollection = { type: 'FeatureCollection', features: [] };
type RegionRenderSnapshot = {
  source: GeoJSONSource; labels: GeoJSONSource; visible: boolean;
  collection: RegionMapState['collection']; category?: RegionMapState['category']; metric?: RegionMapState['metric'];
  night?: boolean; threeD?: boolean; selectedCode?: string | null;
};
const renderedRegions = new WeakMap<Map, RegionRenderSnapshot>();

export function addRegionLayers(map: Map) {
  map.addSource(SOURCE, { type: 'geojson', data: empty, promoteId: 'code',
    attribution: '경계 © <a href="https://github.com/vuski/admdongkor" target="_blank" rel="noreferrer">SGIS · vuski/admdongkor</a> (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>), 경계 단순화·시설 집계' });
  map.addSource(LABEL_SOURCE, { type: 'geojson', data: empty });
  map.addLayer({ id: 'region-area', type: 'fill', source: SOURCE, layout: { visibility: 'none' },
    paint: { 'fill-color': ['get', 'color'], 'fill-opacity': .32 } });
  map.addLayer({ id: 'region-columns', type: 'fill-extrusion', source: SOURCE, layout: { visibility: 'none' },
    paint: { 'fill-extrusion-color': ['get', 'color'], 'fill-extrusion-height': ['get', 'height'],
      'fill-extrusion-base': 0, 'fill-extrusion-opacity': .55, 'fill-extrusion-vertical-gradient': true } });
  // A dark casing keeps white borders distinct from roads on either basemap theme.
  map.addLayer({ id: 'region-boundary-casing', type: 'line', source: SOURCE, layout: { visibility: 'none' },
    paint: { 'line-color': '#24394f', 'line-opacity': .75, 'line-width': 3.8 } });
  map.addLayer({ id: 'region-boundaries', type: 'line', source: SOURCE, layout: { visibility: 'none' },
    paint: { 'line-color': '#ffffff', 'line-opacity': 1, 'line-width': 2 } });
  map.addLayer({ id: 'region-selection', type: 'line', source: SOURCE, layout: { visibility: 'none' },
    filter: ['==', ['get', 'code'], ''], paint: { 'line-color': '#83cfff', 'line-width': 4 } });
  map.addLayer({ id: 'region-labels', type: 'symbol', source: LABEL_SOURCE, layout: { visibility: 'none',
    'text-field': ['get', 'label'], 'text-font': ['Noto Sans Regular'], 'text-size': 13,
    'text-line-height': 1.4, 'text-max-width': 9, 'text-padding': 9,
    'symbol-sort-key': ['get', 'priority'], 'text-allow-overlap': false,
  }, paint: { 'text-color': '#24394f', 'text-halo-color': '#ffffff', 'text-halo-width': 1.6, 'text-halo-blur': .3 } });
}

// A fixed visual ceiling keeps equal percentages equally tall across all administrative scopes.
const WATER_ACCESS_MAX_HEIGHT_M = 1000;

/** Percentages use fixed color/height scales; counts remain relative to the compared regions. */
export function regionRenderData(state: RegionMapState) {
  const features = state.collection?.features ?? [];
  const values = features.map(f => regionValue(f, state.category, state.metric));
  const waterAccess = state.metric === 'water_access';
  const max = waterAccess ? 100 : Math.max(0, ...values.filter((v): v is number => v !== null));
  const colors = createRegionColorScale(values, state.night, state.metric);
  const bounds = collectionBounds(features);
  const maxHeight = waterAccess ? WATER_ACCESS_MAX_HEIGHT_M
    : bounds ? Math.max(180, Math.min(3500, (bounds[3] - bounds[1]) * 111320 * .07)) : 500;
  const labels: FeatureCollection<Point> = { type: 'FeatureCollection', features: [] };
  const areas: FeatureCollection = { type: 'FeatureCollection', features: features.map((f, i) => {
    const value = values[i];
    const ratio = value !== null && max > 0 ? value / max : 0;
    const color = colors.color(value);
    const labelValue = state.metric === 'water_access' && f.properties.water_access?.total_shelters === 0
      ? '등록 대피소 없음' : formatRegionValue(value, state.metric);
    labels.features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: f.properties.center },
      properties: { code: f.properties.code, label: `${f.properties.name}\n${labelValue}`,
        priority: -(value ?? 0) } });
    return { ...f, properties: { code: f.properties.code, color,
      height: ratio * maxHeight, value } };
  }) };
  return { areas, labels };
}

export function updateRegionLayers(map: Map, state: RegionMapState | null) {
  const source = map.getSource(SOURCE) as GeoJSONSource | undefined;
  const labels = map.getSource(LABEL_SOURCE) as GeoJSONSource | undefined;
  if (!source || !labels) return;
  const cached = renderedRegions.get(map);
  // A retry replaces the style's sources even though the Map and React inputs are unchanged.
  const previous = cached?.source === source && cached.labels === labels ? cached : undefined;
  const visible = state !== null;
  if (!previous || previous.visible !== visible) {
    for (const id of NEARBY_LAYERS) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', visible ? 'none' : 'visible');
    for (const id of REGION_LAYERS) map.setLayoutProperty(id, 'visibility', visible ? 'visible' : 'none');
  }
  if (!state) {
    if (!previous || previous.visible) { source.setData(empty); labels.setData(empty); }
    renderedRegions.set(map, { source, labels, visible, collection: null });
    return;
  }
  const night = !!state.night;
  if (!previous?.visible || previous.collection !== state.collection || previous.category !== state.category
    || previous.metric !== state.metric || previous.night !== night) {
    const data = regionRenderData(state);
    source.setData(data.areas); labels.setData(data.labels);
  }
  if (!previous?.visible || previous.threeD !== state.threeD) {
    map.setLayoutProperty('region-columns', 'visibility', state.threeD ? 'visible' : 'none');
    // Avoid stacking two dense fills: roads should remain visible through 3D columns.
    map.setPaintProperty('region-area', 'fill-opacity', state.threeD ? .06 : .32);
  }
  if (!previous?.visible || previous.night !== night) {
    const palette = regionPalette(night);
    map.setPaintProperty('region-boundaries', 'line-color', palette.boundary);
    map.setPaintProperty('region-selection', 'line-color', palette.selection);
    map.setPaintProperty('region-labels', 'text-color', palette.label);
    map.setPaintProperty('region-labels', 'text-halo-color', palette.halo);
  }
  if (!previous?.visible || previous.selectedCode !== state.selectedCode) {
    map.setFilter('region-selection', ['==', ['get', 'code'], state.selectedCode ?? '']);
  }
  renderedRegions.set(map, { source, labels, visible, collection: state.collection, category: state.category,
    metric: state.metric, night, threeD: state.threeD, selectedCode: state.selectedCode });
}

export function fitRegion(map: Map, state: RegionMapState) {
  const bounds = collectionBounds(state.focusRegion ? [state.focusRegion] : state.collection?.features ?? []);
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
