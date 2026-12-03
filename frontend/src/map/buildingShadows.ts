import type { Feature, FeatureCollection, MultiPolygon, Polygon, Position } from 'geojson';
import type { GeoJSONSource, Map as MapLibreMap, MapSourceDataEvent } from 'maplibre-gl';

export const BUILDING_SHADOW = 'building-shadows';
const SOURCE = 'building-shadow-geometry';
const WALL = 'buildings-3d';
const ROLE_WALL = 'building-role-walls';
const MIN_ZOOM = 15;

export function addBuildingShadow(map: MapLibreMap, visibility: 'visible' | 'none') {
  map.addSource(SOURCE, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({
    id: BUILDING_SHADOW, type: 'fill', source: SOURCE, minzoom: MIN_ZOOM, layout: { visibility },
    paint: { 'fill-color': '#344e6f', 'fill-layer-opacity': .21, 'fill-antialias': false },
  }, WALL);
}

// Project the roof and outward-facing edges onto the ground. Overlapping pieces
// share a single layer opacity, so adjoining towers do not darken their seams.
export function groundShadow(geometry: Polygon | MultiPolygon, height: number, lightAzimuth: number): Feature<MultiPolygon> | null {
  if (!Number.isFinite(height) || height <= 1) return null;
  const length = Math.min(74, height * .7);
  const direction = lightAzimuth * Math.PI / 180;
  const east = -Math.sin(direction) * length;
  const north = -Math.cos(direction) * length;
  const pieces: MultiPolygon['coordinates'] = [];
  for (const polygon of geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates) {
    if (!polygon[0] || polygon[0].length < 4) continue;
    const dx = east / (111320 * Math.cos(polygon[0][0][1] * Math.PI / 180));
    const dy = north / 111320;
    const move = ([lon, lat]: Position): Position => [lon + dx, lat + dy];
    const roof = polygon.map(ring => ring.map(move));
    pieces.push(roof);
    polygon.forEach((ring, index) => {
      // Determine which side is solid for either winding, including courtyards.
      let area = 0;
      for (let i = 1; i < ring.length; i++) {
        const a = ring[i - 1], b = ring[i];
        area += (a[0] - ring[0][0]) * (b[1] - ring[0][1]) - (b[0] - ring[0][0]) * (a[1] - ring[0][1]);
      }
      const side = (area > 0) === (index === 0) ? 1 : -1;
      for (let i = 1; i < ring.length; i++) {
        const a = ring[i - 1], b = ring[i];
        if (side * ((b[1] - a[1]) * dx - (b[0] - a[0]) * dy) <= 0) continue;
        pieces.push([[a, b, roof[index][i], roof[index][i - 1], a]]);
      }
    });
  }
  return pieces.length ? { type: 'Feature', properties: {}, geometry: { type: 'MultiPolygon', coordinates: pieces } } : null;
}

export function watchBuildingShadows(map: MapLibreMap) {
  let dirty = true;
  let previousSource: GeoJSONSource | undefined;
  let previousAzimuth: number | undefined;
  let previousWall: string | undefined;
  const moved = () => { dirty = true; };
  const sourceChanged = (event: MapSourceDataEvent) => {
    if ((event.sourceId === 'openmaptiles' || event.sourceId === 'building-role-footprints') &&
        (event.sourceDataType === 'content' || event.coord != null)) dirty = true;
  };
  const refresh = () => {
    const source = map.getSource<GeoJSONSource>(SOURCE);
    if (!source || !map.getLayer(WALL) || !map.getLayer(BUILDING_SHADOW) || map.getZoom() < MIN_ZOOM ||
        map.getLayoutProperty(BUILDING_SHADOW, 'visibility') === 'none') {
      dirty = true;
      return;
    }
    const position = map.getLight()?.position;
    const azimuth = Array.isArray(position) && typeof position[1] === 'number' ? Math.round(position[1]) : 255;
    const wall = map.getLayer(ROLE_WALL) && map.getLayoutProperty(ROLE_WALL, 'visibility') === 'visible' ? ROLE_WALL : WALL;
    if (!dirty && previousSource === source && previousAzimuth === azimuth && previousWall === wall) return;
    dirty = false;
    previousSource = source;
    previousAzimuth = azimuth;
    previousWall = wall;
    const canvas = map.getCanvas();
    const bounds: [[number, number], [number, number]] = [[-64, -64], [canvas.clientWidth + 64, canvas.clientHeight + 64]];
    const data: FeatureCollection<MultiPolygon> = { type: 'FeatureCollection', features: [] };
    for (const building of map.queryRenderedFeatures(bounds, { layers: [wall] })) {
      if (building.geometry.type !== 'Polygon' && building.geometry.type !== 'MultiPolygon') continue;
      const shadow = groundShadow(building.geometry, Number(building.properties.render_height), azimuth);
      if (shadow) data.features.push(shadow);
    }
    source.setData(data);
  };
  // The previous geometry remains anchored during gestures; update when the
  // camera and new tiles settle. Uploading our own source must not re-trigger it.
  map.on('moveend', moved);
  map.on('sourcedata', sourceChanged);
  map.on('idle', refresh);
  return () => {
    map.off('moveend', moved);
    map.off('sourcedata', sourceChanged);
    map.off('idle', refresh);
  };
}
