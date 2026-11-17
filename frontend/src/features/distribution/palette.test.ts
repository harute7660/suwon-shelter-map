import { describe, expect, it } from 'vitest';
import { createRegionColorScale, regionColor, regionPalette } from './palette';

function luminance(hex: string) {
  const linear = [1, 3, 5].map(index => {
    const value = parseInt(hex.slice(index, index + 2), 16) / 255;
    return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
  });
  return linear[0] * .2126 + linear[1] * .7152 + linear[2] * .0722;
}

describe.each([false, true])('regional color scale (night=%s)', night => {
  it('uses every palette stop in order and shares the same continuous legend gradient', () => {
    const values = [10, 20, 30, 40, 50];
    const palette = regionPalette(night);
    const scale = createRegionColorScale(values, night);
    expect(scale.minimum).toBe(10);
    expect(scale.maximum).toBe(50);
    expect(scale.hasNeutral).toBe(false);
    expect(scale.color(10)).toBe(scale.start);
    expect(scale.color(50)).toBe(scale.end);
    expect(values.map(value => scale.color(value))).toEqual(palette.stops);
    expect(scale.stops).toEqual(palette.stops);
    expect(scale.gradient).toBe(`linear-gradient(to right in srgb, ${palette.stops[0]} 0%, ${palette.stops[1]} 25%, ${palette.stops[2]} 50%, ${palette.stops[3]} 75%, ${palette.stops[4]} 100%)`);
    expect(new Set(Array.from({ length: 11 }, (_, index) => scale.color(10 + index * 4))).size).toBe(11);
  });

  it('excludes zero and unknown values from the positive range without changing valid region colors', () => {
    const scale = createRegionColorScale([0, null, 84, 90, 96], night);
    const positiveOnly = createRegionColorScale([84, 90, 96], night);
    expect([scale.minimum, scale.maximum]).toEqual([84, 96]);
    expect(scale.hasNeutral).toBe(true);
    expect(scale.color(0)).toBe(regionPalette(night).empty);
    expect(scale.color(null)).toBe(regionPalette(night).empty);
    for (const value of [84, 90, 96]) expect(scale.color(value)).toBe(positiveOnly.color(value));
  });

  it('assigns a uniform middle color and legend to equal values and a single region', () => {
    const repeated = createRegionColorScale([17, 17, null], night);
    const single = createRegionColorScale([17], night);
    expect([single.minimum, single.maximum]).toEqual([17, 17]);
    expect(repeated.start).toBe(repeated.end);
    expect(single.start).toBe(single.end);
    expect(single.color(17)).toBe(repeated.color(17));
    expect(single.color(17)).toBe(single.start);
    expect(single.start).toBe(regionPalette(night).stops[2]);
    expect(new Set(single.stops)).toEqual(new Set([single.color(17)]));
    expect(single.gradient).toBe(repeated.gradient);
  });

  it('keeps empty, unknown and zero-only collections neutral with valid endpoints', () => {
    for (const values of [[], [null], [Number.NaN, Infinity, -1]] as Array<Array<number | null>>) {
      const scale = createRegionColorScale(values, night);
      expect([scale.minimum, scale.maximum]).toEqual([null, null]);
      expect(scale.start).toBe(regionPalette(night).empty);
      expect(scale.end).toBe(scale.start);
      expect(new Set(scale.stops)).toEqual(new Set([scale.start]));
      expect(scale.color(null)).toBe(scale.start);
      expect(scale.hasNeutral).toBe(values.length > 0);
    }
    const zeros = createRegionColorScale([0, 0, null], night);
    expect([zeros.minimum, zeros.maximum]).toEqual([0, 0]);
    expect(zeros.start).toBe(zeros.end);
    expect(zeros.color(0)).toBe(regionPalette(night).empty);
    expect(zeros.hasNeutral).toBe(true);
  });

  it('handles invalid and out-of-range values without producing malformed colors', () => {
    const scale = createRegionColorScale([10, 20], night);
    for (const value of [Number.NaN, Infinity, -Infinity, -1]) {
      expect(scale.color(value)).toBe(regionPalette(night).empty);
    }
    expect(scale.color(1)).toBe(scale.start);
    expect(scale.color(100)).toBe(scale.end);
  });
});

it('interpolates between the approved steel blue, teal, jade, olive and amber stops', () => {
  const palette = regionPalette();
  expect(palette.stops).toEqual(['#426A92', '#2F929B', '#78B6A3', '#C4CD86', '#D8A54A']);
  expect([.125, .375, .625, .875].map(ratio => regionColor(palette, ratio)))
    .toEqual(['#397e97', '#54a49f', '#9ec295', '#ceb968']);
  expect(regionColor(palette, -1)).toBe(palette.low);
  expect(regionColor(palette, 2)).toBe(palette.high);
});

it('uses a brighter version of each stop for the night palette', () => {
  regionPalette(true).stops.forEach((color, index) => {
    expect(luminance(color)).toBeGreaterThan(luminance(regionPalette().stops[index]));
  });
});

describe.each([false, true])('fixed percentage scale (night=%s)', night => {
  it('keeps 0–100 legend endpoints and the same 70% color for every subset, including a single region', () => {
    const palette = regionPalette(night);
    for (const values of [[10, 70, 90], [10, 70], [70], [70, 70], [0], [null], []]) {
      const scale = createRegionColorScale(values, night, 'water_access');
      expect([scale.minimum, scale.maximum]).toEqual([0, 100]);
      expect([scale.start, scale.end]).toEqual([palette.low, palette.high]);
      expect(scale.stops).toEqual(palette.stops);
      expect(scale.gradient).toBe(createRegionColorScale([0, 100], night, 'water_access').gradient);
      expect(scale.color(70)).toBe(regionColor(palette, .7));
      expect(scale.color(0)).toBe(scale.start);
      expect(scale.color(100)).toBe(scale.end);
    }
  });

  it('distinguishes a measured zero from unavailable data and retains the full percentage gradient', () => {
    const scale = createRegionColorScale([0, 25, 70, 100, null], night, 'water_access');
    expect(scale.color(0)).toBe(regionPalette(night).low);
    expect(scale.color(null)).toBe(regionPalette(night).empty);
    expect(scale.color(0)).not.toBe(scale.color(null));
    expect(scale.hasNeutral).toBe(true);
    expect(createRegionColorScale([0], night, 'water_access').hasNeutral).toBe(false);
    expect(createRegionColorScale([], night, 'water_access').hasNeutral).toBe(false);
    for (const value of [Number.NaN, Infinity, -1, 101]) expect(scale.color(value)).toBe(regionPalette(night).empty);
    expect([0, 25, 50, 75, 100].map(value => scale.color(value))).toEqual(regionPalette(night).stops);
  });
});
