import type { Map, GeoJSONSource } from 'maplibre-gl';
import type { FeatureCollection } from 'geojson';
import type { MapPoi, PoiVisibility } from './poi';
import { FACILITY_DETAIL_ZOOM } from './facilityZoom';
import { setFacilitySourceData } from './facilitySourceData';
export const POI_SOURCE = 'nearby-resources';
export const POI_CLUSTERS = 'resource-clusters';
export const POI_POINTS = 'resource-points';
const POI_COLORS = { fuel: '#96601d', convenience: '#32826b', pharmacy: '#187b87', hospital: '#b85b49', supermarket: '#7962aa' };
export function setNearbyPoiData(map: Map, items: MapPoi[], visible: PoiVisibility, picking: boolean) {
  const source = map.getSource<GeoJSONSource>(POI_SOURCE);
  if (!source) return;
  const data: FeatureCollection = { type: 'FeatureCollection', features: items.filter(p => visible[p.category] && !picking).map(p => ({
    type: 'Feature', id: p.id, properties: { id: p.id, name: p.name, subclass: p.category },
    geometry: { type: 'Point', coordinates: [p.location.longitude, p.location.latitude] },
  })) };
  setFacilitySourceData(map, source, data);
}
function facilityImage(kind: 'fuel' | 'convenience' | 'supermarket' | 'pharmacy' | 'hospital' | 'cluster') {
  const canvas = document.createElement('canvas');
  const cluster = kind === 'cluster';
  canvas.width = cluster ? 144 : 76; canvas.height = cluster ? 80 : 84;
  const ctx = canvas.getContext('2d')!; ctx.scale(2, 2);
  const color = cluster ? '#ffffff' : POI_COLORS[kind];
  ctx.shadowColor = '#16344a30'; ctx.shadowBlur = 5; ctx.shadowOffsetY = 2;
  ctx.beginPath(); ctx.roundRect(3, 3, cluster ? 66 : 32, cluster ? 32 : 32, cluster ? 12 : 11);
  ctx.fillStyle = color; ctx.fill();
  ctx.shadowColor = 'transparent'; ctx.strokeStyle = cluster ? '#d9e6e0' : '#ffffff'; ctx.lineWidth = 1.5; ctx.stroke();
  if (!cluster) {
    ctx.translate(9, 8); ctx.scale(.83, .83); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.8; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const paths = {
      fuel: 'M4 21V4h10v17M2 21h14M4 10h10M14 12h2a2 2 0 0 1 2 2v3a2 2 0 0 0 4 0V8l-4-4M19 5v4h3',
      convenience: 'M4 10v11h16V10M3 10l2-7h14l2 7M3 10q3 5 6 0 3 5 6 0 3 5 6 0M10 21v-7h5v7',
      supermarket: 'M2 3h3l3 13h11l3-9H6M9 7V3M16 7V3M10 21a1 1 0 1 1-2 0 1 1 0 0 1 2 0M19 21a1 1 0 1 1-2 0 1 1 0 0 1 2 0',
      pharmacy: 'M10.5 20.5a6 6 0 0 1-8.5-8.5l10-10a6 6 0 0 1 8.5 8.5Zm-2-12 7 7',
      hospital: 'M5 21V3h14v18M3 21h18M9 21v-5h6v5M9 7h1m4 0h1M9 11h1m4 0h1',
    };
    ctx.stroke(new Path2D(paths[kind]));
  }
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}
export function addNearbyPoiLayers(map: Map) {
  for (const kind of ['fuel', 'convenience', 'supermarket', 'pharmacy', 'hospital', 'cluster'] as const) map.addImage(`resource-${kind}`, facilityImage(kind), { pixelRatio: 2 });
  map.addSource(POI_SOURCE, { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, cluster: true, clusterRadius: 85, clusterMaxZoom: 14, clusterProperties: { fuel_count: ['+', ['case', ['==', ['get', 'subclass'], 'fuel'], 1, 0]], convenience_count: ['+', ['case', ['==', ['get', 'subclass'], 'convenience'], 1, 0]], supermarket_count: ['+', ['case', ['==', ['get', 'subclass'], 'supermarket'], 1, 0]], pharmacy_count: ['+', ['case', ['==', ['get', 'subclass'], 'pharmacy'], 1, 0]], hospital_count: ['+', ['case', ['==', ['get', 'subclass'], 'hospital'], 1, 0]] } });
  map.addLayer({ id: POI_CLUSTERS, type: 'circle', source: POI_SOURCE, minzoom: FACILITY_DETAIL_ZOOM, filter: ['has', 'point_count'],
    paint: {
      'circle-radius': ['step', ['get', 'point_count'], 12, 100, 15],
      'circle-stroke-width': 1.5, 'circle-stroke-color': '#355563',
      'circle-color': ['case',
        ['==', ['get', 'fuel_count'], ['get', 'point_count']], POI_COLORS.fuel,
        ['==', ['get', 'convenience_count'], ['get', 'point_count']], POI_COLORS.convenience,
        ['==', ['get', 'supermarket_count'], ['get', 'point_count']], POI_COLORS.supermarket,
        ['==', ['get', 'pharmacy_count'], ['get', 'point_count']], POI_COLORS.pharmacy,
        ['==', ['get', 'hospital_count'], ['get', 'point_count']], POI_COLORS.hospital,
        '#475969'],
    } });
  map.addLayer({ id: 'resource-cluster-count', type: 'symbol', source: POI_SOURCE, minzoom: FACILITY_DETAIL_ZOOM, filter: ['has', 'point_count'],
    layout: { 'text-field': ['to-string', ['get', 'point_count_abbreviated']], 'text-font': ['Noto Sans Regular'],
      'text-size': 12, 'text-allow-overlap': true, 'text-ignore-placement': true },
    paint: { 'text-color': '#ffffff' } });
  map.addLayer({ id: POI_POINTS, type: 'symbol', source: POI_SOURCE, minzoom: FACILITY_DETAIL_ZOOM, filter: ['!', ['has', 'point_count']], layout: {
    'icon-image': ['concat', 'resource-', ['get', 'subclass']], 'icon-allow-overlap': true,
  } });
  map.addLayer({ id: 'resource-names', type: 'symbol', source: POI_SOURCE, filter: ['!', ['has', 'point_count']], minzoom: 15, layout: {
    'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': 11, 'text-anchor': 'top', 'text-offset': [0, 1.4],
  }, paint: { 'text-color': '#304a32', 'text-halo-color': '#fff', 'text-halo-width': 2 } });
}
