import { describe, expect, it } from 'vitest';
import { createNeighborhood } from './neighborhood';
import { campus, nearby } from './offline';
import type { Kind, Manifest, Row } from './offline';

const group = '1016_298';
const manifest: Manifest = {
  cells: { [group]: ['civil', 'places'] }, districts: [], bounds: [126, 37, 128, 38],
  boundaryDate: '', sources: {} as Manifest['sources'], onlineURL: '',
};
const rows: Row[] = [
  ['z', '대피소', 'shelter', ...campus.point, '', ''],
  ['b', '급수시설', 'water', 127.0358, 37.301, '', ''],
  ['a', '약국', 'pharmacy', ...campus.point, '', ''],
  ['c', '병원', 'hospital', 127.0358, 37.303, '', ''],
];
const civil = 'cells/' + group + '-civil.json';
const places = 'cells/' + group + '-places.json';
describe('Android category filters within one search area', () => {
  it('reads each facility group once, sharing in-flight work and retaining the original distance order', async () => {
    const reads: string[] = [];
    async function read<T>(file: string) {
      reads.push(file);
      return (file === civil ? rows.slice(0, 2) : rows.slice(2)) as T;
    }
    const view = createNeighborhood(manifest, campus.point, 2000, read);
    const shelter = view.facilitiesFor(['shelter'])!;
    expect(view.facilitiesFor(['water'])).toBe(shelter);
    const loading = shelter();
    expect(shelter()).toBe(loading);
    const selections: Kind[][] = [['shelter'], ['water'], ['pharmacy'], ['water', 'pharmacy'], ['water', 'shelter', 'pharmacy', 'hospital']];
    for (const kinds of selections) {
      const candidates = await view.facilitiesFor(kinds)!();
      expect(candidates.filter(p => kinds.includes(p.row[2]))).toEqual(nearby(rows, campus.point, 2000, kinds));
    }
    expect(reads).toEqual([civil, places]);
    expect(view.facilitiesFor([])).toBeNull();
  });
  it('can retry an unavailable facility group in a new query', async () => {
    let failed = true;
    async function read<T>() {
      if (failed) throw Error('unavailable');
      return rows.slice(0, 2) as T;
    }
    const first = createNeighborhood(manifest, campus.point, 2000, read);
    await expect(first.facilitiesFor(['shelter'])!()).rejects.toThrow('unavailable');
    failed = false;
    const retry = createNeighborhood(manifest, campus.point, 2000, read);
    await expect(retry.facilitiesFor(['shelter'])!()).resolves.toHaveLength(2);
  });
});
