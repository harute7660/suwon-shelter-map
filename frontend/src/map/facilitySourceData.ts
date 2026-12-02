import type { GeoJSONSource, Map } from 'maplibre-gl';
import type { FeatureCollection } from 'geojson';

const pending = new WeakMap<GeoJSONSource, Promise<void>>();

/** A tile already in flight can finish with the previous filter after a source replacement. */
export function setFacilitySourceData(map: Map, source: GeoJSONSource, data: FeatureCollection) {
  const busy = pending.has(source) || !map.loaded() || map.isMoving();
  const applied = source.setData(data);
  if (pending.get(source) === applied) return;
  if (busy) pending.set(source, applied);
  const isCurrent = () => pending.get(source) === applied && map.getSource(source.id) === source;
  function refresh() {
    if (!isCurrent()) return;
    pending.delete(source);
    map.refreshTiles(source.id);
  }
  void applied.then(() => {
    if (!busy || !isCurrent()) return;
    if (map.loaded() && !map.isMoving()) refresh();
    else map.once('idle', refresh);
  }, error => {
    if (pending.has(source) && pending.get(source) !== applied) return;
    pending.delete(source);
    if (map.getSource(source.id) === source) map.fire('error', { error, sourceId: source.id });
  });
}
