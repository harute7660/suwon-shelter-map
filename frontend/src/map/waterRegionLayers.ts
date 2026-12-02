import type { GeoJSONSource, Map } from 'maplibre-gl';
import type { FeatureCollection, Point } from 'geojson';
import type { RegionMapState, WaterShelterFeature, WaterShelterProperties } from '../features/distribution/types';
import { setFacilitySourceData } from './facilitySourceData';

export const WATER_REGION_SOURCE = 'region-water-shelters';
export const WATER_REGION_CLUSTERS = 'region-water-shelter-clusters';
export const WATER_REGION_PINS = 'region-water-shelter-pins';
export const WATER_REGION_HIT_LAYERS = [WATER_REGION_CLUSTERS, WATER_REGION_PINS];
const empty: FeatureCollection = { type: 'FeatureCollection', features: [] };
const renderedWater = new WeakMap<Map, {
  source: GeoJSONSource; visible: boolean; collection: RegionMapState['waterShelters']; selectedId: string | null;
}>();

/** The region bundle already contains qualifying shelters only; never reuse the capped nearby list. */
export function waterShelterRenderData(state: RegionMapState | null): FeatureCollection<Point, WaterShelterProperties & { selected: boolean }> {
  const features = state?.metric === 'water_access' ? state.waterShelters?.features ?? [] : [];
  return { type: 'FeatureCollection', features: features.map(feature => ({ ...feature,
    properties: { ...feature.properties, selected: feature.properties.id === state?.selectedWaterShelterId },
  })) };
}

export function selectedWaterShelter(state: RegionMapState | null): WaterShelterFeature | undefined {
  if (state?.metric !== 'water_access' || !state.selectedWaterShelterId) return undefined;
  return state.waterShelters?.features.find(feature => feature.properties.id === state.selectedWaterShelterId);
}

export function addWaterRegionLayers(map: Map) {
  map.addSource(WATER_REGION_SOURCE, { type: 'geojson', data: empty, cluster: true, clusterRadius: 44, clusterMaxZoom: 14 });
  map.addLayer({ id: WATER_REGION_CLUSTERS, source: WATER_REGION_SOURCE, type: 'symbol', filter: ['has', 'point_count'],
    layout: { visibility: 'none', 'icon-image': 'resource-cluster', 'icon-allow-overlap': false,
      'text-field': ['concat', '대피소 ', ['to-string', ['get', 'point_count_abbreviated']]],
      'text-font': ['Noto Sans Regular'], 'text-size': 11, 'text-offset': [0, -.1] },
    paint: { 'text-color': '#285f53' } });
  map.addLayer({ id: WATER_REGION_PINS, source: WATER_REGION_SOURCE, type: 'symbol', filter: ['all', ['!', ['has', 'point_count']], ['!=', ['get', 'selected'], true]],
    layout: { visibility: 'none', 'icon-image': ['case', ['get', 'selected'], 'selected-pin', 'shelter-pin'],
      'icon-size': ['case', ['get', 'selected'], .88, .72], 'icon-anchor': 'bottom',
      'icon-allow-overlap': true, 'icon-ignore-placement': true,
      'text-field': ['case', ['get', 'selected'], ['get', 'name'], ''], 'text-font': ['Noto Sans Regular'],
      'text-size': 12, 'text-anchor': 'top', 'text-offset': [0, .3], 'text-max-width': 14,
    }, paint: { 'text-color': '#183f36', 'text-halo-color': '#ffffff', 'text-halo-width': 1.5 } });
}

export function updateWaterRegionLayers(map: Map, state: RegionMapState | null) {
  const source = map.getSource(WATER_REGION_SOURCE) as GeoJSONSource | undefined;
  if (!source) return;
  const visible = state?.metric === 'water_access' && !!state.waterShelters;
  const collection = visible ? state.waterShelters : null;
  const selectedId = visible ? state.selectedWaterShelterId ?? null : null;
  const cached = renderedWater.get(map);
  const previous = cached?.source === source ? cached : undefined;
  if (!previous || previous.collection !== collection || previous.selectedId !== selectedId) {
    setFacilitySourceData(map, source, waterShelterRenderData(state));
  }
  if (!previous || previous.visible !== visible) {
    for (const layer of WATER_REGION_HIT_LAYERS) map.setLayoutProperty(layer, 'visibility', visible ? 'visible' : 'none');
  }
  renderedWater.set(map, { source, visible, collection, selectedId });
}
