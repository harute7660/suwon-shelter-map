import type { ExpressionSpecification, GeoJSONSource, Map } from 'maplibre-gl';
import { addBuildingShadow, BUILDING_SHADOW } from './buildingShadows';
import { BUILDING_USES } from './buildingUsePalette';
import { BUILDING_ROLE_SOURCE } from './buildingRoleEvidence';

export const BUILDING_WALL = 'buildings-3d';
export const BUILDING_ROOF = 'building-roofs-3d';
export const ROLE_WALL = 'building-role-walls';
export const ROLE_ROOF = 'building-role-roofs';
const height: ExpressionSpecification = ['max', 0, ['to-number', ['get', 'render_height'], 0]];
const drawable: ExpressionSpecification = ['!=', ['get', 'hide_3d'], true];
const neutral = BUILDING_USES.find(use => use.id === 'unknown')!;
type Visibility = 'visible' | 'none';

function colorByUse(shade: 'day' | 'night' | 'dayWall' | 'nightWall'): ExpressionSpecification {
  const [first, ...rest] = BUILDING_USES;
  const entries = rest.flatMap(use => use.id === 'unknown' ? [] : [use.id, use[shade]]);
  return ['match', ['get', 'role'], first.id, first[shade], ...entries, neutral[shade]];
}

export const dayBuildings = { wall: neutral.dayWall, roof: neutral.day, roleWall: colorByUse('dayWall'), roleRoof: colorByUse('day') };
export const nightBuildings = { wall: neutral.nightWall, roof: neutral.night, roleWall: colorByUse('nightWall'), roleRoof: colorByUse('night') };
const originalBaseVisibility = new WeakMap<Map, Visibility>();
const classifiedSource = new WeakMap<Map, GeoJSONSource>();
const active = new WeakSet<Map>();

function syncBaseExtrusion(map: Map, visibility: Visibility) {
  if (map.getLayer('building-3d')) {
    map.setLayoutProperty('building-3d', 'visibility', visibility === 'visible' ? 'none' : originalBaseVisibility.get(map) ?? 'visible');
  }
}

export function addBuildingLayers(map: Map, visibility: Visibility) {
  if (!map.getSource('openmaptiles')) return;
  if (map.getLayer('building-3d')) originalBaseVisibility.set(map, map.getLayoutProperty('building-3d', 'visibility') === 'none' ? 'none' : 'visible');
  syncBaseExtrusion(map, visibility);
  map.addSource(BUILDING_ROLE_SOURCE, { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, tolerance: 0, maxzoom: 16 });
  for (const classified of [false, true]) {
    const source = classified ? { source: BUILDING_ROLE_SOURCE } : { source: 'openmaptiles', 'source-layer': 'building' };
    const layout = { visibility: classified ? 'none' as const : visibility };
    map.addLayer({
      ...source, id: classified ? ROLE_WALL : BUILDING_WALL, type: 'fill-extrusion', minzoom: 14, filter: drawable, layout,
      paint: {
        'fill-extrusion-color': classified ? dayBuildings.roleWall : dayBuildings.wall,
        'fill-extrusion-height': height, 'fill-extrusion-base': ['max', 0, ['to-number', ['get', 'render_min_height'], 0]],
        'fill-extrusion-opacity': 1, 'fill-extrusion-vertical-gradient': true,
      },
    }, 'range-fill');
    map.addLayer({
      ...source, id: classified ? ROLE_ROOF : BUILDING_ROOF, type: 'fill-extrusion', minzoom: 15,
      layout, filter: ['all', drawable, ['>', height, 2]],
      paint: {
        'fill-extrusion-color': classified ? dayBuildings.roleRoof : dayBuildings.roof,
        'fill-extrusion-base': ['+', height, .03],
        'fill-extrusion-height': ['+', height, .38],
        'fill-extrusion-vertical-gradient': false,
      },
    }, 'range-fill');
  }
  addBuildingShadow(map, visibility);
  setBuildingVisibility(map, visibility);
}

// Draw one building mesh at a time. Shading two identical sets of vertical
// faces causes a striped effect as the camera rotates, even with distinct roof heights.
function showMesh(map: Map) {
  const hasRoles = !!classifiedSource.get(map) && classifiedSource.get(map) === map.getSource(BUILDING_ROLE_SOURCE);
  for (const id of [BUILDING_WALL, BUILDING_ROOF, ROLE_WALL, ROLE_ROOF]) {
    const classified = id === ROLE_WALL || id === ROLE_ROOF;
    const value = active.has(map) && classified === hasRoles ? 'visible' : 'none';
    if (map.getLayer(id) && map.getLayoutProperty(id, 'visibility') !== value) map.setLayoutProperty(id, 'visibility', value);
  }
}

export function buildingModeActive(map: Map) { return active.has(map); }
export function setBuildingRolesReady(map: Map, ready: boolean) {
  const source = map.getSource<GeoJSONSource>(BUILDING_ROLE_SOURCE);
  if (ready && source) classifiedSource.set(map, source);
  else classifiedSource.delete(map);
  showMesh(map);
}

export function setBuildingVisibility(map: Map, visibility: Visibility) {
  if (visibility === 'visible') active.add(map); else active.delete(map);
  syncBaseExtrusion(map, visibility);
  if (map.getLayer(BUILDING_SHADOW)) map.setLayoutProperty(BUILDING_SHADOW, 'visibility', visibility);
  showMesh(map);
}
