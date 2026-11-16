import type { BBox, Feature, FeatureCollection, MultiPolygon, Polygon } from 'geojson';

export type RegionCategory = 'shelter' | 'water' | 'fuel' | 'convenience' | 'supermarket' | 'pharmacy' | 'hospital';
export type RegionMetric = 'count' | 'density';
export type RegionProperties = {
  code: string;
  name: string;
  parent_code: string;
  parent_name: string;
  province: string;
  area_km2: number;
  counts: Record<RegionCategory, number | null>;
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
};
