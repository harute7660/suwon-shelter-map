import type { FeatureCollection, Polygon } from 'geojson';
import type { GeoJSONSourceDiff } from 'maplibre-gl';

type Entry = { id: number; role: string };
export type BuildingFootprintSnapshot = { byKey: ReadonlyMap<string, Entry>; nextId: number };

export function emptyBuildingFootprints(): BuildingFootprintSnapshot {
  return { byKey: new Map(), nextId: 1 };
}

export function diffBuildingFootprints(previous: BuildingFootprintSnapshot, next: FeatureCollection<Polygon>) {
  const byKey = new Map<string, Entry>();
  let nextId = previous.nextId;
  const diff: GeoJSONSourceDiff = {};
  for (const feature of next.features) {
    // The classifier keys footprints by height, base and geometry. Keep those long keys
    // on the main thread; MapLibre only needs a short numeric ID for each visible shape.
    const key = feature.id;
    if (typeof key !== 'string') throw new Error('Expected a classified building footprint key');
    const role: string = feature.properties?.role ?? 'unknown';
    const existing = previous.byKey.get(key);
    if (existing?.role === role) {
      byKey.set(key, existing);
    } else if (existing) {
      byKey.set(key, { id: existing.id, role });
      (diff.update ??= []).push({ id: existing.id, addOrUpdateProperties: [{ key: 'role', value: role }] });
    } else {
      const id = nextId++;
      byKey.set(key, { id, role });
      (diff.add ??= []).push({ ...feature, id });
    }
  }
  for (const [key, entry] of previous.byKey) {
    if (!byKey.has(key)) (diff.remove ??= []).push(entry.id);
  }
  if (!diff.add && !diff.update && !diff.remove) return { snapshot: previous, diff: null };
  return { snapshot: { byKey, nextId }, diff };
}
