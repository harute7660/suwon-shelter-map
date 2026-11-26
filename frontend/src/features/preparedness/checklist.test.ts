import { afterEach, expect, it, vi } from 'vitest';
import { CHECKLIST_KEY, loadChecklist, parseChecklist, saveChecklist } from './checklist';

afterEach(() => vi.unstubAllGlobals());
it('recovers from malformed and outdated persisted checklist data', () => {
  expect(parseChecklist('{broken')).toEqual([]);
  expect(parseChecklist('{"water":true}')).toEqual([]);
  expect(parseChecklist('["water","water","deleted-item",3,null,"food"]')).toEqual(['water', 'food']);
});
it('restores checked items after remount without changing unrelated local data', () => {
  const saved = new Map<string, string>([['map-location', 'preserve']]);
  vi.stubGlobal('localStorage', { getItem: (key: string) => saved.get(key), setItem: (key: string, value: string) => saved.set(key, value) });
  expect(saveChecklist(['water', 'radio'])).toBe(true);
  expect(loadChecklist()).toEqual({ checked: ['water', 'radio'], unavailable: false });
  expect(saved.get(CHECKLIST_KEY)).toBe('["water","radio"]');
  expect(saved.get('map-location')).toBe('preserve');
});
it('does not crash or claim persistence when browser storage is blocked or full', () => {
  vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('quota'); } });
  expect(loadChecklist()).toEqual({ checked: [], unavailable: true });
  expect(saveChecklist(['water'])).toBe(false);
});
