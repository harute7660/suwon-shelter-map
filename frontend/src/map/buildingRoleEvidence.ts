import type { Feature, FeatureCollection, Geometry, Polygon, Position } from 'geojson';
import type { GeoJSONSource, Map as MapLibreMap, MapSourceDataEvent } from 'maplibre-gl';
import type { BuildingUseId } from './buildingUsePalette';
import { loadBuildingUsePoints } from './buildingUsePoints';
import { diffBuildingFootprints, emptyBuildingFootprints } from './buildingFootprintDiff';

export const BUILDING_ROLE_SOURCE = 'building-role-footprints';
type Bounds = { west: number; east: number; south: number; north: number };
type Land = { role: BuildingUseId; rings: Position[][]; bounds: Bounds; area: number };
type UsePoint = { longitude: number; latitude: number; role: BuildingUseId };
type SpatialFeature = Pick<Feature<Geometry>, 'geometry' | 'properties'>;

const landRoles: Record<string, BuildingUseId | undefined> = {
  residential: 'residential', industrial: 'industrial', commercial: 'commercial', retail: 'commercial',
  railway: 'transit', bus_station: 'transit', school: 'education', college: 'education',
  university: 'education', kindergarten: 'education',
};
const poiClasses = ['police', 'fire_station', 'town_hall', 'railway', 'bus', 'bus_station', 'school', 'college',
  'university', 'kindergarten'];

function poiRole(properties: SpatialFeature['properties']): BuildingUseId | undefined {
  if (!properties || Number(properties.layer) < 0 || Number(properties.level) < 0 || properties.indoor) return;
  const { class: kind, subclass } = properties;
  if (kind === 'police' || kind === 'fire_station' || kind === 'town_hall') return 'civic';
  // Subway stops often project under an unrelated above-ground building. Use surface station evidence only.
  if ((kind === 'railway' && subclass === 'station') || kind === 'bus_station' || (kind === 'bus' && subclass === 'bus_station')) return 'transit';
  if (['school', 'college', 'university', 'kindergarten'].includes(kind)) return 'education';
}

function polygons(geometry: Geometry): Position[][][] {
  return geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.type === 'MultiPolygon' ? geometry.coordinates : [];
}

function ringBounds(ring: Position[]): Bounds {
  let west = Infinity, east = -Infinity, south = Infinity, north = -Infinity;
  for (const [x, y] of ring) {
    west = Math.min(west, x); east = Math.max(east, x);
    south = Math.min(south, y); north = Math.max(north, y);
  }
  return { west, east, south, north };
}
function intersects(a: Bounds, b: Bounds) {
  return a.west <= b.east && b.west <= a.east && a.south <= b.north && b.south <= a.north;
}
function containsBox(a: Bounds, b: Bounds) {
  return a.west <= b.west && a.east >= b.east && a.south <= b.south && a.north >= b.north;
}

// At high zoom a station's identifying point may lie beyond the viewport while part
// of its roof is still visible. Include the visible footprint's full extent for the tag lookup.
export function buildingLookupBounds(buildings: SpatialFeature[], viewport: Bounds): Bounds {
  const lookup = { ...viewport };
  for (const { geometry } of buildings) {
    for (const rings of polygons(geometry)) {
      if (!rings[0]?.length) continue;
      const bounds = ringBounds(rings[0]);
      if (!intersects(bounds, viewport)) continue;
      lookup.west = Math.min(lookup.west, bounds.west);
      lookup.east = Math.max(lookup.east, bounds.east);
      lookup.south = Math.min(lookup.south, bounds.south);
      lookup.north = Math.max(lookup.north, bounds.north);
    }
  }
  return lookup;
}

// 0 outside, 1 inside, 2 on an edge. Exclude boundary POIs shared by two adjacent buildings.
function ringLocation(x: number, y: number, ring: Position[]): number {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x1, y1] = ring[i], [x2, y2] = ring[j];
    if (x >= Math.min(x1, x2) && x <= Math.max(x1, x2) && y >= Math.min(y1, y2) && y <= Math.max(y1, y2) &&
        Math.abs((x - x1) * (y2 - y1) - (y - y1) * (x2 - x1)) < 1e-15) return 2;
    if ((y1 > y) !== (y2 > y) && x < (x2 - x1) * (y - y1) / (y2 - y1) + x1) inside = !inside;
  }
  return inside ? 1 : 0;
}
function inPolygon(x: number, y: number, rings: Position[][], includeBoundary = false) {
  const outer = ringLocation(x, y, rings[0]);
  if (!outer || (outer === 2 && !includeBoundary)) return false;
  for (let h = 1; h < rings.length; h++) if (ringLocation(x, y, rings[h]) !== 0) return false;
  return true;
}

function crosses(a: Position, b: Position, c: Position, d: Position) {
  if (Math.max(a[0], b[0]) <= Math.min(c[0], d[0]) || Math.min(a[0], b[0]) >= Math.max(c[0], d[0]) ||
      Math.max(a[1], b[1]) <= Math.min(c[1], d[1]) || Math.min(a[1], b[1]) >= Math.max(c[1], d[1])) return false;
  const side = (p: Position, q: Position, r: Position) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return side(a,b,c) * side(a,b,d) < 0 && side(c,d,a) * side(c,d,b) < 0;
}
function withinZone(footprint: Position[][], zone: Position[][]) {
  const shell = footprint[0];
  if (!shell.every(([x, y]) => inPolygon(x, y, zone, true))) return false;
  // Vertex containment alone misses a site cutting across a concave parcel or enclosing a hole.
  for (const ring of zone) {
    if (ring !== zone[0] && ring[0] && inPolygon(ring[0][0], ring[0][1], footprint)) return false;
    for (let i = 1; i < shell.length; i++) {
      for (let j = 1; j < ring.length; j++) {
        if (crosses(shell[i-1], shell[i], ring[j-1], ring[j])) return false;
      }
    }
  }
  return true;
}

// Bound lookup costs on dense metropolitan tiles. Coordinates here are WGS84 degrees.
const cell = (v: number) => Math.floor(v / .004);
function pointGrid(points: UsePoint[]) {
  const cells = new Map<string, UsePoint[]>();
  for (const point of points) {
    const key = `${cell(point.longitude)},${cell(point.latitude)}`;
    const bucket = cells.get(key);
    if (bucket) bucket.push(point); else cells.set(key, [point]);
  }
  return cells;
}
function containedRole(grid: ReturnType<typeof pointGrid>, box: Bounds, rings: Position[][]) {
  let role: BuildingUseId | undefined;
  for (let x = cell(box.west); x <= cell(box.east); x++) {
    for (let y = cell(box.south); y <= cell(box.north); y++) {
      for (const point of grid.get(`${x},${y}`) ?? []) {
        if (point.longitude < box.west || point.longitude > box.east || point.latitude < box.south || point.latitude > box.north ||
            !inPolygon(point.longitude, point.latitude, rings)) continue;
        if (role && role !== point.role) return 'unknown';
        role = point.role;
      }
    }
  }
  return role;
}

export function classifyBuildingFootprints(buildings: SpatialFeature[], lands: SpatialFeature[], pois: SpatialFeature[],
  tagged: UsePoint[], viewport: Bounds): FeatureCollection<Polygon> {
  const exact = pointGrid(tagged);
  const civicPoints: UsePoint[] = [];
  for (const { properties, geometry } of pois) {
    const role = poiRole(properties);
    if (role && geometry.type === 'Point') civicPoints.push({ role, longitude: geometry.coordinates[0], latitude: geometry.coordinates[1] });
  }
  const places = pointGrid(civicPoints);
  const zones: Land[] = [];
  for (const { properties, geometry } of lands) {
    const role = landRoles[properties?.class];
    if (!role) continue;
    for (const rings of polygons(geometry)) {
      if (!rings[0]?.length) continue;
      const bounds = ringBounds(rings[0]);
      if (intersects(bounds, viewport)) zones.push({ role, bounds, rings, area: (bounds.east - bounds.west) * (bounds.north - bounds.south) });
    }
  }
  zones.sort((a, b) => a.area - b.area);
  const result: FeatureCollection<Polygon> = { type: 'FeatureCollection', features: [] };
  const seen = new Set<string>();
  for (const { properties, geometry } of buildings) {
    const height = Number(properties?.render_height);
    if (properties?.hide_3d === true || !Number.isFinite(height) || height <= 0) continue;
    const base = Number(properties?.render_min_height) || 0;
    // OpenFreeMap groups geometrically unrelated footprints by extrusion attributes into one feature.
    for (const rings of polygons(geometry)) {
      if (!rings[0] || rings[0].length < 4) continue;
      const bounds = ringBounds(rings[0]);
      if (!intersects(bounds, viewport)) continue;
      let role = containedRole(exact, bounds, rings) ?? containedRole(places, bounds, rings);
      if (!role) {
        role = zones.find(zone => containsBox(zone.bounds, bounds) && withinZone(rings, zone.rings))?.role;
      }
      const key = `${height}/${base}/${JSON.stringify(rings)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      result.features.push({ type: 'Feature', id: key, properties: { role: role ?? 'unknown', render_height: height, render_min_height: base },
        geometry: { type: 'Polygon', coordinates: rings } });
    }
  }
  return result;
}

export function watchBuildingRoles(map: MapLibreMap, onReady: (ready: boolean) => void, isActive: () => boolean) {
  let tilesChanged = true;
  let retryOnMove = false;
  let current: GeoJSONSource | undefined;
  let snapshot = emptyBuildingFootprints();
  let request: AbortController | undefined;
  let coverage: Bounds | undefined;
  let ready = false;
  function setReady(value: boolean) {
    if (ready === value) return;
    ready = value;
    onReady(value);
  }
  function viewBounds(): Bounds {
    const b = map.getBounds();
    return { west: b.getWest(), south: b.getSouth(), east: b.getEast(), north: b.getNorth() };
  }
  // A zoom-out always uncovers a strip of new map. Keep the coloured buildings
  // underneath the camera while that strip loads; only a disjoint jump needs the base mesh.
  const moved = () => {
    if (retryOnMove) tilesChanged = true;
    if (coverage && visible()) setReady(intersects(coverage, viewBounds()));
  };
  const moving = () => { request?.abort(); };
  const tiles = (event: MapSourceDataEvent) => {
    if (event.sourceId === 'openmaptiles' && (event.sourceDataType === 'content' || event.coord)) tilesChanged = true;
  };
  function visible() {
    return isActive() && map.getZoom() >= 14;
  }
  function refresh() {
    const source = map.getSource<GeoJSONSource>(BUILDING_ROLE_SOURCE);
    if (source !== current) {
      request?.abort();
      request = undefined;
      current = source;
      snapshot = emptyBuildingFootprints();
      coverage = undefined;
      tilesChanged = true;
      retryOnMove = false;
      setReady(false);
    }
    if (!source || !visible() || map.isMoving() || request || !map.getSource('openmaptiles') ||
        !map.isSourceLoaded('openmaptiles')) return;
    const view = viewBounds();
    if (coverage) setReady(intersects(coverage, view));
    if (!tilesChanged && coverage && containsBox(coverage, view)) return;
    const controller = new AbortController();
    request = controller;
    tilesChanged = false;
    retryOnMove = false;
    const padX = (view.east - view.west) * .25, padY = (view.north - view.south) * .25;
    const bounds = { west: view.west - padX, east: view.east + padX, south: view.south - padY, north: view.north + padY };
    const buildings = map.querySourceFeatures('openmaptiles', { sourceLayer: 'building' });
    const ownsSource = () => request === controller && map.getSource(BUILDING_ROLE_SOURCE) === source;
    async function update(target: GeoJSONSource) {
      if (!buildings.length) { retryOnMove = true; return; }
      let exact: UsePoint[];
      try {
        exact = await loadBuildingUsePoints(buildingLookupBounds(buildings, bounds), controller.signal);
      } catch {
        // Keep a proven classification if its local index is temporarily unavailable.
        // For a new area the basemap's land use and POIs are still useful.
        if (controller.signal.aborted || !ownsSource()) return;
        retryOnMove = true;
        if (coverage && intersects(coverage, view)) return;
        exact = [];
      }
      if (controller.signal.aborted || !ownsSource() || !visible()) return;
      const query = (sourceLayer: string, classes: string[]) => map.querySourceFeatures('openmaptiles',
        { sourceLayer, filter: ['in', ['get', 'class'], ['literal', classes]] });
      const footprints = classifyBuildingFootprints(buildings, query('landuse', Object.keys(landRoles)), query('poi', poiClasses), exact, bounds);
      if (!footprints.features.length) { retryOnMove = true; return; }
      const next = diffBuildingFootprints(snapshot, footprints);
      if (next.diff) await target.updateData(next.diff);
      // An upload already sent to MapLibre survives a gesture. Commit its IDs
      // before preparing another diff, even if the camera moved in the meantime.
      if (!ownsSource()) return;
      snapshot = next.snapshot;
      coverage = bounds;
      if (visible()) setReady(intersects(bounds, viewBounds()));
    }
    void update(source).catch(() => {
      // A failed upload leaves the last usable mesh onscreen; retry on the next map event.
      if (ownsSource()) retryOnMove = true;
    }).finally(() => {
      if (request !== controller) return;
      request = undefined;
      if (controller.signal.aborted) tilesChanged = true;
      if (tilesChanged && !map.isMoving()) map.triggerRepaint();
    });
  }
  map.on('movestart', moving); map.on('moveend', moved); map.on('sourcedata', tiles); map.on('idle', refresh);
  return () => {
    request?.abort();
    request = undefined;
    map.off('movestart', moving); map.off('moveend', moved); map.off('sourcedata', tiles); map.off('idle', refresh);
  };
}
