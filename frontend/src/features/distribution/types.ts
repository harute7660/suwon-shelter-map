import type { BBox, Feature, FeatureCollection, MultiPolygon, Polygon, Point as GeoPoint } from 'geojson';

export type RegionCategory = 'shelter' | 'water' | 'fuel' | 'convenience' | 'supermarket' | 'pharmacy' | 'hospital';
export type RegionMetric = 'count' | 'water_access';
export type WaterAccess = { nearby_shelters: number; total_shelters: number };
export type WaterShelterProperties = {
  id: string; name: string; address: string; dong_code: string; district_code: string;
  nearest_water_id: string; nearest_water_name: string; nearest_water_address: string;
  nearest_water_coordinates?: [number, number];
  water_distance_m: number;
};
export type WaterShelterFeature = Feature<GeoPoint, WaterShelterProperties>;
export type WaterShelterCollection = FeatureCollection<GeoPoint, WaterShelterProperties> & {
  meta: { schema_version: number; radius_m: number; distance_method: string;
    district_code: string; total_shelters: number; nearby_shelters: number };
};
export type RegionProperties = {
  code: string;
  name: string;
  parent_code: string;
  parent_name: string;
  province: string;
  area_km2: number;
  counts: Record<RegionCategory, number | null>;
  water_access?: WaterAccess;
  center: [number, number];
};
export type RegionFeature = Feature<Polygon | MultiPolygon, RegionProperties>;
export type RegionMetadata = {
  schema_version: number;
  boundary_date: string;
  generated_at: string;
  boundary_source: { url: string; provider: string; license: string; license_url: string };
  sources: { kind: string; source_url: string; fetched_at: string; data_date?: string }[];
  coverage: string;
  note: string;
};
export type RegionCollection = FeatureCollection<Polygon | MultiPolygon, RegionProperties> & {
  meta?: RegionMetadata;
  bbox?: BBox;
};
export type RegionMapState = {
  collection: RegionCollection | null;
  category: RegionCategory;
  metric: RegionMetric;
  selectedCode: string | null;
  threeD: boolean;
  night?: boolean;
  onSelect: (code: string) => void;
  onToggle3D: () => void;
  waterShelters?: WaterShelterCollection | null;
  selectedWaterShelterId?: string | null;
  onSelectWaterShelter?: (id: string) => void;
  onClearWaterShelter?: () => void;
  focusRegion?: RegionFeature | null;
  waterDetail?: boolean;
};
