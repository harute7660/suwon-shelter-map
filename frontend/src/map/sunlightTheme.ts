import type { Map, LayerSpecification } from 'maplibre-gl';
import type { Sunlight } from '../features/sunlight/solar';
import { BUILDING_ROOF, BUILDING_WALL, ROLE_WALL, ROLE_ROOF, dayBuildings, nightBuildings } from './buildingStyle';
import { BUILDING_SHADOW } from './buildingShadows';

type PaintProperty = Parameters<Map['getPaintProperty']>[1];
type PaintChange = { id: string; property: PaintProperty; original: ReturnType<Map['getPaintProperty']>; night: string };
// Capture the basemap before the app adds its own layers.
export function createSunlightTheme(map: Map) {
  const changes: PaintChange[] = [];
  const originalLight = map.getLight();
  const add = (layer: LayerSpecification, property: PaintProperty, night: string) => {
    changes.push({ id: layer.id, property, original: map.getPaintProperty(layer.id, property), night });
  };
  for (const layer of map.getStyle().layers) {
    const source = 'source-layer' in layer ? layer['source-layer'] : '';
    if (layer.type === 'background') add(layer, 'background-color', '#18232d');
    if (layer.type === 'fill') {
      add(layer, 'fill-color', source === 'water' ? '#0d2638' : source === 'building' ? '#344553'
        : source === 'park' || source === 'landcover' ? '#20362f' : '#23313c');
      if (map.getPaintProperty(layer.id, 'fill-outline-color') !== undefined) add(layer, 'fill-outline-color', '#3c4e58');
    }
    if (layer.type === 'fill-extrusion') add(layer, 'fill-extrusion-color', '#52677c');
    if (layer.type === 'line') add(layer, 'line-color', source === 'waterway' ? '#24455c'
      : layer.id.includes('casing') ? '#202a34' : source === 'boundary' ? '#718090'
      : /motorway|trunk|primary/.test(layer.id) ? '#817762' : '#4d606d');
    if (layer.type === 'symbol' && layer.layout?.['text-field']) {
      add(layer, 'text-color', '#d0dde6'); add(layer, 'text-halo-color', '#18232d');
    }
  }
  let wasNight: boolean | undefined;
  return (sunlight: Sunlight | null, regions = false, nearby3D = false) => {
    const night = sunlight ? !sunlight.isDay : false;
    if (night !== wasNight) {
      // No setStyle(): preserve loaded tiles, custom sources, selection and route layers.
      for (const change of changes) if (map.getLayer(change.id)) {
        map.setPaintProperty(change.id, change.property, night ? change.night : change.original);
      }
      for (const layer of ['shelter-cluster-disc', 'resource-clusters']) {
        if (map.getLayer(layer)) map.setPaintProperty(layer, 'circle-stroke-color', night ? '#f3cf70' : '#355563');
      }
      if (map.getLayer('range-casing')) map.setPaintProperty('range-casing', 'line-opacity', night ? 0 : .9);
      if (map.getLayer('range-outline')) {
        map.setPaintProperty('range-outline', 'line-color', night ? '#f3cf70' : '#17191b');
        map.setPaintProperty('range-outline', 'line-opacity', night ? .95 : 1);
        map.setPaintProperty('range-outline', 'line-width', night ? 2 : 2.5);
        map.setPaintProperty('range-outline', 'line-dasharray', night ? [3, 3] : undefined);
      }
      const colors = night ? nightBuildings : dayBuildings;
      if (map.getLayer(BUILDING_WALL)) map.setPaintProperty(BUILDING_WALL, 'fill-extrusion-color', colors.wall);
      if (map.getLayer(BUILDING_ROOF)) map.setPaintProperty(BUILDING_ROOF, 'fill-extrusion-color', colors.roof);
      if (map.getLayer(ROLE_WALL)) map.setPaintProperty(ROLE_WALL, 'fill-extrusion-color', colors.roleWall);
      if (map.getLayer(ROLE_ROOF)) map.setPaintProperty(ROLE_ROOF, 'fill-extrusion-color', colors.roleRoof);
      if (map.getLayer(BUILDING_SHADOW)) map.setPaintProperty(BUILDING_SHADOW, 'fill-layer-opacity', night ? .07 : .21);
      wasNight = night;
    }
    if (regions) {
      // Analytical columns need readable faces even when the real sun is below the horizon.
      // Viewport anchoring keeps their contrast stable while rotating the map.
      map.setLight({ anchor: 'viewport', position: [1.5, 210, 30], color: '#ffffff', intensity: .3 });
      return;
    }
    if (!sunlight) {
      map.setLight(nearby3D ? { anchor: 'map', position: [1.5, 255, 56], color: '#fff3e1', intensity: .38 } : originalLight);
      return;
    }
    const daylightColor = nearby3D ? '#fff3e1' : '#ffffff';
    map.setLight({ anchor: 'map',
      position: [1.5, sunlight.azimuth, Math.max(0, Math.min(90, 90 - sunlight.altitude))],
      color: night ? '#b8cce7' : sunlight.altitude < 12 ? '#ffdfb4' : daylightColor,
      intensity: night ? .25 : nearby3D ? .38 : .45,
    });
  };
}
