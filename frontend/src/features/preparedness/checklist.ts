import { BAG_EXTRAS, BAG_ITEMS } from './evacuationBag';

export const CHECKLIST_KEY = 'shelter-map.emergency-bag.v1';
const ids = new Set([...BAG_ITEMS, ...BAG_EXTRAS].map(item => item.id));
export function parseChecklist(raw: string | null): string[] {
  try {
    const value: unknown = JSON.parse(raw || 'null');
    if (!Array.isArray(value)) return [];
    return [...new Set(value.filter((id): id is string => typeof id === 'string' && ids.has(id)))];
  } catch { return []; }
}
export function loadChecklist(): { checked: string[]; unavailable: boolean } {
  try { return { checked: parseChecklist(localStorage.getItem(CHECKLIST_KEY)), unavailable: false }; }
  catch { return { checked: [], unavailable: true }; }
}
export function saveChecklist(checked: string[]): boolean {
  try { localStorage.setItem(CHECKLIST_KEY, JSON.stringify(checked)); return true; }
  catch { return false; }
}
