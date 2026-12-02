import { existsSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { CHECKLIST_KEY, loadChecklist, parseChecklist, saveChecklist } from './checklist';
import { BAG_ITEMS } from './content';
import { BAG_PRODUCTS } from './bagProducts';
import { BAG_EXTRAS } from './evacuationBag';

afterEach(() => vi.unstubAllGlobals());
it('restores optional supplies alongside an existing bag without counting them as core items', () => {
  const optional = BAG_EXTRAS.map(item => item.id);
  expect(parseChecklist(JSON.stringify(['water', ...optional, optional[0], 'removed']))).toEqual(['water', ...optional]);
  expect(BAG_ITEMS.some(item => optional.includes(item.id))).toBe(false);
});
it('gives every listed item a distinct, restorable ID and its own pixel illustration', () => {
  const ids = BAG_ITEMS.map(item => item.id);
  expect(parseChecklist(JSON.stringify(ids))).toEqual(ids);
  for (const id of ids) {
    for (const path of [`${id}.jpg`, `thumb/${id}.webp`, `detail/${id}.webp`]) {
      const image = new URL(`../../../public/images/emergency/${path}`, import.meta.url);
      expect(existsSync(image), path).toBe(true);
    }
  }
});
it('links every supply to a specific Coupang listing and retains full-bag items in a saved checklist', () => {
  expect(Object.keys(BAG_PRODUCTS).sort()).toEqual(BAG_ITEMS.map(item => item.id).sort());
  for (const { productId, label } of Object.values(BAG_PRODUCTS)) {
    expect(productId).toMatch(/^\d+$/);
    expect(label.trim().length).toBeGreaterThan(0);
  }
  const compact = BAG_ITEMS.filter(item => item.compact).map(item => item.id);
  expect(compact).toContain('medicine');
  expect(compact).not.toContain('repair-tape');
  expect(parseChecklist('["medicine","repair-tape"]')).toEqual(['medicine', 'repair-tape']);
});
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
