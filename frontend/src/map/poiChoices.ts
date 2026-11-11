import type { MapPoi, PoiVisibility } from './poi';

type PoiHit = { properties?: { id?: unknown } | null };

// The icon and its label can both be hit; only IDs identify a store. Different
// stores may share a name, category and exact address-derived coordinates.
export function collectPoiChoices(hits: PoiHit[], items: MapPoi[], visible: PoiVisibility): MapPoi[] {
  const byId = new Map(items.filter(item => item.id && visible[item.category]).map(item => [item.id, item]));
  const ids = new Set(hits.map(hit => hit.properties?.id).filter((id): id is string => typeof id === 'string'));
  return [...ids].map(id => byId.get(id)).filter((item): item is MapPoi => !!item);
}
