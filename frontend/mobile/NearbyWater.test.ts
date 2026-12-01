import { describe, expect, it } from 'vitest';
import { nearestWater } from './NearbyWater';
import type { Row } from './offline';

// The shelter lies on the west edge of a cell. Its closest water point is in the next cell.
const shelter: Row = ['s', '대피소', 'shelter', 127.1251, 37.31, '', ''];
const water = (id: string, longitude: number): Row => [id, id, 'water', longitude, 37.31, '', ''];
const files: Record<string, Row[]> = {
  'cells/1016_298-civil.json': [water('가까운 급수시설', 127.1249)],
  'cells/1017_298-civil.json': [shelter, water('다른 급수시설', 127.127)],
};
const cells = { '1016_298': ['civil', 'places'], '1017_298': ['civil'] };

describe('selected shelter water access', () => {
  it('reads civil shards across a cell boundary and measures from the shelter', async () => {
    const nearest = await nearestWater(shelter, cells, async file => files[file]);
    expect(nearest?.row[0]).toBe('가까운 급수시설');
    expect(nearest?.distance).toBeGreaterThan(16);
    expect(nearest?.distance).toBeLessThan(20);
  });
  it('does not show a facility outside the 500 m radius', async () => {
    expect(await nearestWater(shelter, cells, async () => [shelter, water('먼 급수시설', 127.14)])).toBeNull();
  });
  it('reports unreadable shards separately from a valid empty result', async () => {
    await expect(nearestWater(shelter, cells, async () => { throw new Error('읽기 오류'); })).rejects.toThrow('읽기 오류');
    expect(await nearestWater(shelter, {}, async () => [])).toBeNull();
  });
});
