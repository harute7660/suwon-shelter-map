import type { FeatureCollection, MultiPolygon, Position } from 'geojson';

const METERS_PER_DEGREE = 111_320;

function validPoint(point: Position): boolean {
  return Number.isFinite(point[0]) && Number.isFinite(point[1])
    && Math.abs(point[0]) <= 180 && Math.abs(point[1]) < 90;
}

/** Thin roof ribbons use ordinary extrusions; MapLibre line layers have no height. */
export function regionRoofEdges(areas: FeatureCollection): FeatureCollection<MultiPolygon> {
  const features: FeatureCollection<MultiPolygon>['features'] = [];
  for (const feature of areas.features) {
    const height: unknown = feature.properties?.height;
    const geometry = feature.geometry;
    if (typeof height !== 'number' || !Number.isFinite(height) || height <= 0
      || (geometry.type !== 'Polygon' && geometry.type !== 'MultiPolygon')) continue;

    const halfWidth = Math.max(8, Math.min(160, height / 40)) / 2;
    const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
    const coordinates: MultiPolygon['coordinates'] = [];
    for (const polygon of polygons) for (const ring of polygon) {
      if (ring.length < 3) continue;
      // Closing an already closed ring only adds a zero-length segment, skipped below.
      for (let i = 0; i < ring.length; i++) {
        const start = ring[i], end = ring[(i + 1) % ring.length];
        if (!validPoint(start) || !validPoint(end)) continue;
        const longitudeScale = METERS_PER_DEGREE * Math.cos((start[1] + end[1]) * Math.PI / 360);
        const east = (end[0] - start[0]) * longitudeScale;
        const north = (end[1] - start[1]) * METERS_PER_DEGREE;
        const length = Math.hypot(east, north);
        // This local projection is intended for Korean regions, not dateline-spanning edges.
        if (length < .001 || longitudeScale < 1 || Math.abs(end[0] - start[0]) > 180) continue;
        const offsetLng = -north / length * halfWidth / longitudeScale;
        const offsetLat = east / length * halfWidth / METERS_PER_DEGREE;
        const first: Position = [start[0] - offsetLng, start[1] - offsetLat];
        coordinates.push([[
          first,
          [end[0] - offsetLng, end[1] - offsetLat],
          [end[0] + offsetLng, end[1] + offsetLat],
          [start[0] + offsetLng, start[1] + offsetLat],
          [...first],
        ]]);
      }
    }
    if (coordinates.length) features.push({ type: 'Feature',
      properties: { code: feature.properties?.code, height },
      geometry: { type: 'MultiPolygon', coordinates } });
  }
  return { type: 'FeatureCollection', features };
}
