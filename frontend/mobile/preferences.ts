import { KINDS } from './offline';
import type { Center, Kind } from './offline';

const storageKey = 'shelter.mobile.map.v1';
export const searchRadii = [500, 1000, 2000, 5000];
export type MapPreferences = { region: Center | null; radius: number; kinds: Kind[] };
const defaults: MapPreferences = { region: null, radius: 2000, kinds: ['shelter', 'water'] };

function readRegion(value: unknown): Center | null {
  if (!value || typeof value !== 'object' || !('name' in value) || !('point' in value)) return null;
  if (typeof value.name !== 'string' || !value.name.endsWith(' 중심') || value.name.length > 120) return null;
  if (!Array.isArray(value.point) || value.point.length !== 2) return null;
  const [lon, lat] = value.point;
  if (typeof lon !== 'number' || typeof lat !== 'number' ||
    !(lon >= 124 && lon <= 132 && lat >= 33 && lat <= 39)) return null;
  return { name: value.name, point: [lon, lat] };
}

export function loadMapPreferences(): MapPreferences {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return defaults;
    const saved = JSON.parse(raw);
    if (!saved || typeof saved !== 'object') return defaults;
    const kinds = Array.isArray(saved.kinds)
      ? (Object.keys(KINDS) as Kind[]).filter(kind => saved.kinds.includes(kind)) : defaults.kinds;
    return {
      region: readRegion(saved.region),
      radius: searchRadii.includes(saved.radius) ? saved.radius : defaults.radius,
      kinds: !kinds.length && saved.kinds?.length ? defaults.kinds : kinds,
    };
  } catch {
    return defaults;
  }
}

export function saveMapPreferences(prefs: MapPreferences) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(prefs));
  } catch { /* Storage may be unavailable. The in-memory settings still work. */ }
}
