import type { FeatureCollection, Point as GeoPoint } from 'geojson';
import { toLngLat } from '../shared/geo';
import type { Shelter } from '../shared/types';

export const CANDIDATE_COLORS = ['#0b786b', '#4168c3', '#9b4a9c'];

export function shelterFeatures(shelters: Shelter[], candidateIds: string[]): FeatureCollection<GeoPoint> {
  return {
    type: 'FeatureCollection',
    features: shelters.map(shelter => {
      const rank = candidateIds.indexOf(shelter.id);
      return {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: toLngLat(shelter.location) },
        properties: {
          id: shelter.id, name: shelter.name, address: shelter.address,
          color: rank < 0 ? '#466b5e' : CANDIDATE_COLORS[rank], candidate: rank >= 0,
        },
      };
    }),
  };
}
