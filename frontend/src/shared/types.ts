import type { components } from './api.generated';
export type Point = components['schemas']['Point'];
export type Shelter = components['schemas']['Shelter'];
export type Incident = components['schemas']['Incident'];
export type Facility = components['schemas']['Facility'];
export type WalkingRoute = components['schemas']['WalkingRoute'];
export type Metadata = components['schemas']['Metadata'];
export type Dataset<T> = { meta: Metadata; items: T[] };
export type Resource<T> = {
  data: Dataset<T> | null;
  loading: boolean;
  error: string | null;
};
