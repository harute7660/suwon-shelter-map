import { describe, expect, it } from 'vitest';
import { shelterFeatures } from './shelterFeatures';
import type { Shelter } from '../shared/types';

describe('nationwide shelter map data', () => {
  it('plots all shelters, not just the three nearby candidates, with popup addresses', () => {
    const shelters: Shelter[] = Array.from({ length: 8 }, (_, i) => ({
      id: String(i), name: 'TEST ONLY <b>name</b>', address: `TEST ONLY address ${i}`,
      location: { longitude: 126 + i * .1, latitude: 33 + i * .5 },
    }));
    const result = shelterFeatures(shelters, ['2', '3', '4']);
    expect(result.features).toHaveLength(8);
    expect(result.features[0].geometry.coordinates).toEqual([126, 33]);
    expect(result.features[0].properties).toMatchObject({
      name: 'TEST ONLY <b>name</b>', address: 'TEST ONLY address 0', candidate: false,
    });
    expect(result.features[2].properties?.candidate).toBe(true);
    expect(result.features[3].properties?.color).not.toBe(result.features[2].properties?.color);
  });
});
