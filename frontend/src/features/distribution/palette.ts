import type { RegionMetric } from './types';

function mix(start: string, end: string, ratio: number) {
  const channels = [1, 3, 5].map(index => {
    const from = parseInt(start.slice(index, index + 2), 16);
    const to = parseInt(end.slice(index, index + 2), 16);
    return Math.round(from + (to - from) * ratio).toString(16).padStart(2, '0');
  });
  return `#${channels.join('')}`;
}

/** The map and legend share one scale; night changes appearance, never the metric. */
export function regionPalette(night = false) {
  return night ? {
    low: '#b8cee1', high: '#4c6e8d', empty: '#485460', accent: '#3c6586',
    boundary: '#edf3f8', selection: '#83cfff', label: '#f3f6fa', halo: '#243345',
  } : {
    low: '#c2d4e4', high: '#234c73', empty: '#c4ccd4', accent: '#3c6586',
    boundary: '#ffffff', selection: '#007eae', label: '#24394f', halo: '#ffffff',
  };
}

export function regionColor(palette: ReturnType<typeof regionPalette>, ratio: number) {
  return mix(palette.low, palette.high, Math.max(0, Math.min(1, ratio)));
}

export type RegionColorScale = {
  minimum: number | null;
  maximum: number | null;
  start: string;
  end: string;
  color: (value: number | null) => string;
  hasNeutral: boolean;
};

/** Percentages have an absolute scale; counts span the full compared collection, never the viewport. */
export function createRegionColorScale(values: Array<number | null>, night = false, metric: RegionMetric = 'count'): RegionColorScale {
  const palette = regionPalette(night);
  if (metric === 'water_access') {
    const valid = (value: number | null): value is number => value !== null && Number.isFinite(value) && value >= 0 && value <= 100;
    return {
      minimum: 0, maximum: 100, start: palette.low, end: palette.high,
      hasNeutral: values.some(value => !valid(value)),
      color: value => valid(value) ? regionColor(palette, value / 100) : palette.empty,
    };
  }
  const positive = values.filter((value): value is number => value !== null && Number.isFinite(value) && value > 0);
  const hasNeutral = values.some(value => value === null || !Number.isFinite(value) || value <= 0);
  if (!positive.length) {
    const endpoint = values.some(value => value === 0) ? 0 : null;
    return { minimum: endpoint, maximum: endpoint, start: palette.empty, end: palette.empty,
      color: () => palette.empty, hasNeutral };
  }
  const minimum = Math.min(...positive), maximum = Math.max(...positive);
  const uniform = minimum === maximum;
  const midpoint = regionColor(palette, .5);
  return {
    minimum, maximum, start: uniform ? midpoint : palette.low, end: uniform ? midpoint : palette.high,
    hasNeutral,
    color(value) {
      if (value === null || !Number.isFinite(value) || value <= 0) return palette.empty;
      return uniform ? midpoint : regionColor(palette, (value - minimum) / (maximum - minimum));
    },
  };
}
