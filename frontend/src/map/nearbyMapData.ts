import type { GeoJSONSource, Map } from 'maplibre-gl';
import type { FeatureCollection } from 'geojson';
import type { NearbyPlace } from '../features/facilities/nearbyPlaces';
import type { Point } from '../shared/types';
import { toLngLat } from '../shared/geo';
import { setFacilitySourceData } from './facilitySourceData';

type NearbyMapData = {
  shelters: NearbyPlace[]; selectedId: string | null; origin: Point | null; radiusM: number; picking: boolean;
};

/** Keep unrelated selection/radius updates from serializing and reclustering both sources. */
export function createNearbyMapDataUpdater(map: Map) {
  let previousShelters: NearbyMapData['shelters'] | undefined;
  let previousSelectedId: NearbyMapData['selectedId'] | undefined;
  let shelterSource: GeoJSONSource | undefined;
  let rangeSource: GeoJSONSource | undefined;
  let previousRange: string | undefined;
  return (props: NearbyMapData) => {
    const shelters = map.getSource('shelters') as GeoJSONSource | undefined;
    if (shelters && (shelters !== shelterSource || props.shelters !== previousShelters || props.selectedId !== previousSelectedId)) {
      const features: FeatureCollection = { type: 'FeatureCollection', features: props.shelters.map(s => ({
        type: 'Feature', geometry: { type: 'Point', coordinates: toLngLat(s.location) },
        properties: { id: s.id, kind: s.kind, rank: s.rank, selected: s.id === props.selectedId },
      })) };
      setFacilitySourceData(map, shelters, features);
      shelterSource = shelters; previousShelters = props.shelters; previousSelectedId = props.selectedId;
    }
    const range = map.getSource('search-range') as GeoJSONSource | undefined;
    const rangeKey = props.origin && !props.picking ? `${props.origin.longitude},${props.origin.latitude},${props.radiusM}` : '';
    if (range && (range !== rangeSource || rangeKey !== previousRange)) {
      const features: FeatureCollection = { type: 'FeatureCollection', features: [] };
      if (props.origin && !props.picking) {
        const { longitude: lon, latitude: lat } = props.origin;
        const ring = Array.from({ length: 65 }, (_, i) => {
          const angle = i / 64 * Math.PI * 2;
          return [lon + Math.sin(angle) * props.radiusM / (111320 * Math.cos(lat * Math.PI / 180)), lat + Math.cos(angle) * props.radiusM / 111320];
        });
        features.features.push({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [ring] }, properties: {} });
      }
      setFacilitySourceData(map, range, features);
      rangeSource = range; previousRange = rangeKey;
    }
  };
}
