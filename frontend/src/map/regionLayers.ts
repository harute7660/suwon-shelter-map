import type { Map, GeoJSONSource, ExpressionSpecification } from 'maplibre-gl';
import type { FeatureCollection, Point } from 'geojson';
import type { RegionMapState } from '../features/distribution/types';
import { collectionBounds, formatRegionValue, regionValue } from '../features/distribution/distribution';
import { createRegionColorScale, regionPalette } from '../features/distribution/palette';
import { regionLabelCard } from './regionLabelCard';
import { regionRoofEdges } from './regionRoofEdges';
import { regionAltitudeMaxZoom } from './regionCamera';

const SOURCE = 'administrative-regions';
const LABEL_SOURCE = 'administrative-region-labels';
const ROOF_SOURCE = 'administrative-region-roofs';
const LABEL_CARD = 'region-label-card';
const COMPACT_LABEL: ExpressionSpecification = ['format',
  ['get', 'name'], {},
  '  ', {},
  ['get', 'valueLabel'], { 'font-scale': .92, 'text-color': '#c5d4d7' },
];
export const REGION_HEIGHT_EXAGGERATION = 3;
export const REGION_PITCH = 52;
export const REGION_HIT_LAYERS = ['region-area', 'region-columns', 'region-labels'];
const REGION_LAYERS = [...REGION_HIT_LAYERS, 'region-boundary-casing', 'region-boundaries', 'region-selection', 'region-roof-edges'];
const NEARBY_LAYERS = ['range-fill', 'range-casing', 'range-outline', 'shelter-cluster-disc', 'shelter-clusters', 'shelter-pins',
  'resource-clusters', 'resource-cluster-count', 'resource-points', 'resource-names',
  'walking-route-halo', 'walking-route-lines', 'walking-route-ends', 'walking-route-numbers'];
const empty: FeatureCollection = { type: 'FeatureCollection', features: [] };
type RegionRenderSnapshot = {
  source: GeoJSONSource; labels: GeoJSONSource; roofs: GeoJSONSource; roofsReady: boolean; visible: boolean;
  collection: RegionMapState['collection']; category?: RegionMapState['category']; metric?: RegionMapState['metric'];
  night?: boolean; threeD?: boolean; selectedCode?: string | null;
};
const renderedRegions = new WeakMap<Map, RegionRenderSnapshot>();

export function addRegionLayers(map: Map) {
  map.addImage(LABEL_CARD, regionLabelCard(), { pixelRatio: 2,
    stretchX: [[12, 20]], stretchY: [[12, 20]], content: [2, 2, 30, 30] });
  map.addSource(SOURCE, { type: 'geojson', data: empty, promoteId: 'code',
    attribution: '경계 © <a href="https://github.com/vuski/admdongkor" target="_blank" rel="noreferrer">SGIS · vuski/admdongkor</a> (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>), 경계 단순화·시설 집계' });
  map.addSource(LABEL_SOURCE, { type: 'geojson', data: empty });
  map.addSource(ROOF_SOURCE, { type: 'geojson', data: empty });
  map.addLayer({ id: 'region-area', type: 'fill', source: SOURCE, layout: { visibility: 'none' },
    paint: { 'fill-color': ['get', 'color'], 'fill-opacity': .32 } });
  map.addLayer({ id: 'region-columns', type: 'fill-extrusion', source: SOURCE, layout: { visibility: 'none' },
    paint: { 'fill-extrusion-color': ['get', 'color'], 'fill-extrusion-height': ['get', 'height'],
      'fill-extrusion-base': 0, 'fill-extrusion-opacity': .68, 'fill-extrusion-vertical-gradient': true } });
  map.addLayer({ id: 'region-roof-edges', type: 'fill-extrusion', source: ROOF_SOURCE, layout: { visibility: 'none' },
    paint: { 'fill-extrusion-color': '#ffffff', 'fill-extrusion-base': ['+', ['get', 'height'], 2],
      'fill-extrusion-height': ['+', ['get', 'height'], 4],
      'fill-extrusion-opacity': .95, 'fill-extrusion-vertical-gradient': false } });
  // A dark casing keeps white borders distinct from roads on either basemap theme.
  map.addLayer({ id: 'region-boundary-casing', type: 'line', source: SOURCE, layout: { visibility: 'none' },
    paint: { 'line-color': '#24394f', 'line-opacity': .75, 'line-width': 3.8 } });
  map.addLayer({ id: 'region-boundaries', type: 'line', source: SOURCE, layout: { visibility: 'none' },
    paint: { 'line-color': '#ffffff', 'line-opacity': 1, 'line-width': 2 } });
  map.addLayer({ id: 'region-selection', type: 'line', source: SOURCE, layout: { visibility: 'none' },
    filter: ['==', ['get', 'code'], ''], paint: { 'line-color': '#83cfff', 'line-width': 4 } });
  map.addLayer({ id: 'region-labels', type: 'symbol', source: LABEL_SOURCE, layout: { visibility: 'none',
    'icon-image': LABEL_CARD, 'icon-text-fit': 'both', 'icon-text-fit-padding': [3, 7, 3, 7],
    'icon-allow-overlap': false, 'icon-pitch-alignment': 'viewport', 'icon-rotation-alignment': 'viewport',
    'text-field': ['get', 'label'], 'text-font': ['Noto Sans Regular'], 'text-size': 13,
    'text-line-height': 1.4, 'text-max-width': 9, 'text-padding': 12,
    'text-pitch-alignment': 'viewport', 'text-rotation-alignment': 'viewport',
    'symbol-height-anchor': 'absolute', 'symbol-height-offset': ['get', 'height'],
    'symbol-sort-key': ['get', 'priority'], 'text-allow-overlap': false,
  }, paint: { 'text-color': '#24394f', 'text-halo-color': '#ffffff', 'text-halo-width': 1.6, 'text-halo-blur': .3 } });
}

// A fixed visual ceiling keeps equal percentages equally tall across all administrative scopes.
const WATER_ACCESS_MAX_HEIGHT_M = 1000;

/** Percentages use fixed color/height scales; counts remain relative to the compared regions. */
export function regionRenderData(state: RegionMapState) {
  const features = state.collection?.features ?? [];
  const commonCity = features[0]?.properties.name.split(' ').slice(0, -1).join(' ');
  const shortNames = features.length > 1 && commonCity
    && features.every(feature => feature.properties.name.startsWith(`${commonCity} `));
  const values = features.map(f => regionValue(f, state.category, state.metric));
  const waterAccess = state.metric === 'water_access';
  const max = waterAccess ? 100 : Math.max(0, ...values.filter((v): v is number => v !== null));
  const colors = createRegionColorScale(values, state.night, state.metric);
  const bounds = collectionBounds(features);
  const maxHeight = REGION_HEIGHT_EXAGGERATION * (waterAccess ? WATER_ACCESS_MAX_HEIGHT_M
    : bounds ? Math.max(180, Math.min(3500, (bounds[3] - bounds[1]) * 111320 * .07)) : 500);
  const labels: FeatureCollection<Point> = { type: 'FeatureCollection', features: [] };
  const areas: FeatureCollection = { type: 'FeatureCollection', features: features.map((f, i) => {
    const value = values[i];
    const ratio = value !== null && max > 0 ? value / max : 0;
    const height = ratio * maxHeight;
    const color = colors.color(value);
    const labelValue = state.metric === 'water_access' && f.properties.water_access?.total_shelters === 0
      ? '등록 대피소 없음' : formatRegionValue(value, state.metric);
    const labelName = shortNames ? f.properties.name.slice(commonCity.length + 1) : f.properties.name;
    labels.features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: f.properties.center },
      properties: { code: f.properties.code, label: `${labelName}\n${labelValue}`,
        name: labelName, valueLabel: labelValue, height, priority: -(value ?? 0) } });
    return { ...f, properties: { code: f.properties.code, color,
      height, value } };
  }) };
  return { areas, labels };
}

export function updateRegionLayers(map: Map, state: RegionMapState | null) {
  const source = map.getSource(SOURCE) as GeoJSONSource | undefined;
  const labels = map.getSource(LABEL_SOURCE) as GeoJSONSource | undefined;
  const roofs = map.getSource(ROOF_SOURCE) as GeoJSONSource | undefined;
  if (!source || !labels || !roofs) return;
  const cached = renderedRegions.get(map);
  // A retry replaces the style's sources even though the Map and React inputs are unchanged.
  const previous = cached?.source === source && cached.labels === labels && cached.roofs === roofs ? cached : undefined;
  const visible = state !== null;
  if (!previous || previous.visible !== visible) {
    for (const id of NEARBY_LAYERS) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', visible ? 'none' : 'visible');
    for (const id of REGION_LAYERS) map.setLayoutProperty(id, 'visibility', visible ? 'visible' : 'none');
  }
  if (!state) {
    if (!previous || previous.visible) { source.setData(empty); labels.setData(empty); roofs.setData(empty); }
    renderedRegions.set(map, { source, labels, roofs, roofsReady: false, visible, collection: null });
    return;
  }
  const night = !!state.night;
  const dataChanged = !previous?.visible || previous.collection !== state.collection
    || previous.category !== state.category || previous.metric !== state.metric;
  const appearanceChanged = dataChanged || previous?.night !== night;
  // Keep hidden roof data reusable, but invalidate it whenever its geometry or heights change.
  let roofsReady = !dataChanged && !!previous?.roofsReady;
  if (appearanceChanged || (state.threeD && !roofsReady)) {
    const data = regionRenderData(state);
    if (appearanceChanged) { source.setData(data.areas); labels.setData(data.labels); }
    if (state.threeD && !roofsReady) {
      roofs.setData(regionRoofEdges(data.areas));
      roofsReady = true;
    }
  }
  if (!previous?.visible || previous.threeD !== state.threeD) {
    map.setLayoutProperty('region-columns', 'visibility', state.threeD ? 'visible' : 'none');
    map.setLayoutProperty('region-roof-edges', 'visibility', state.threeD ? 'visible' : 'none');
    map.setLayoutProperty('region-labels', 'symbol-height-offset', state.threeD ? ['get', 'height'] : 0);
    map.setLayoutProperty('region-labels', 'icon-image', state.threeD ? LABEL_CARD : '');
    map.setLayoutProperty('region-labels', 'text-field', state.threeD ? COMPACT_LABEL : ['get', 'label']);
    map.setLayoutProperty('region-labels', 'text-size', state.threeD ? 12 : 13);
    map.setLayoutProperty('region-labels', 'text-max-width', state.threeD ? 40 : 9);
    map.setLayoutProperty('region-labels', 'text-padding', state.threeD ? 7 : 12);
    // Avoid stacking two dense fills: roads should remain visible through 3D columns.
    map.setPaintProperty('region-area', 'fill-opacity', state.threeD ? .06 : .32);
  }
  if (!previous?.visible || previous.night !== night || previous.threeD !== state.threeD) {
    const palette = regionPalette(night);
    map.setPaintProperty('region-boundaries', 'line-color', palette.boundary);
    map.setPaintProperty('region-selection', 'line-color', palette.selection);
    map.setPaintProperty('region-labels', 'text-color', state.threeD ? '#f5f8f9' : palette.label);
    map.setPaintProperty('region-labels', 'text-halo-color', palette.halo);
    map.setPaintProperty('region-labels', 'text-halo-width', state.threeD ? 0 : 1.6);
  }
  if (!previous?.visible || previous.selectedCode !== state.selectedCode) {
    map.setFilter('region-selection', ['==', ['get', 'code'], state.selectedCode ?? '']);
  }
  renderedRegions.set(map, { source, labels, roofs, roofsReady, visible, collection: state.collection, category: state.category,
    metric: state.metric, night, threeD: state.threeD, selectedCode: state.selectedCode });
}

export function fitRegion(map: Map, state: RegionMapState) {
  const bounds = collectionBounds(state.focusRegion ? [state.focusRegion] : state.collection?.features ?? []);
  if (!bounds) return;
  const { clientWidth: width, clientHeight: height } = map.getContainer();
  const controlsHeight = map.getContainer().closest('.map-stage')
    ?.querySelector<HTMLElement>('.distribution-controls')?.offsetHeight ?? 250;
  const padding = width >= 960 ? { left: 390, right: 65, top: state.threeD ? 150 : 60, bottom: 60 }
    : { left: 25, right: 45, top: Math.min(controlsHeight + (state.threeD ? 90 : 30), height * (state.threeD ? .62 : .47)), bottom: Math.min(115, height * .2) };
  const heights = state.threeD ? regionRenderData(state).areas.features
    .filter(feature => !state.focusRegion || feature.properties!.code === state.focusRegion.properties.code)
    .map(feature => Number(feature.properties!.height)) : [];
  const maxZoom = state.threeD ? regionAltitudeMaxZoom(Math.max(0, ...heights), bounds[3], height,
    height - padding.top - padding.bottom, map.getMinZoom()) : 13.5;
  map.fitBounds([[bounds[0], bounds[1]], [bounds[2], bounds[3]]], {
    maxZoom, duration: 650, absolutePadding: true, pitch: state.threeD ? REGION_PITCH : 0, bearing: 0, padding,
  });
}
