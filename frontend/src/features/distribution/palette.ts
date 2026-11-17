import type { RegionMetric } from './types';

function mix(start: string, end: string, ratio: number) {
  const channels = [1, 3, 5].map(index => {
    const from = parseInt(start.slice(index, index + 2), 16);
    const to = parseInt(end.slice(index, index + 2), 16);
    return Math.round(from + (to - from) * ratio).toString(16).padStart(2, '0');
  });
  return `#${channels.join('')}`;
}

const DAY_STOPS = ['#426A92', '#2F929B', '#78B6A3', '#C4CD86', '#D8A54A'] as const;
const NIGHT_STOPS = ['#658DB5', '#4BABAE', '#93CBB4', '#D5DC9C', '#E8B85E'] as const;

function gradient(stops: readonly string[]) {
  return `linear-gradient(to right in srgb, ${stops.map((color, index) => `${color} ${index / (stops.length - 1) * 100}%`).join(', ')})`;
}

/** The map and legend share one scale; night changes appearance, never the metric. */
export function regionPalette(night = false) {
  const stops = night ? NIGHT_STOPS : DAY_STOPS;
  const scale = { stops, low: stops[0], high: stops[stops.length - 1] };
  return night ? {
    ...scale, empty: '#485460', accent: '#3c6586',
    boundary: '#edf3f8', selection: '#83cfff', label: '#f3f6fa', halo: '#243345',
  } : {
    ...scale, empty: '#c4ccd4', accent: '#3c6586',
    boundary: '#ffffff', selection: '#007eae', label: '#24394f', halo: '#ffffff',
  };
}

export function regionColor(palette: ReturnType<typeof regionPalette>, ratio: number) {
  const position = Math.max(0, Math.min(1, ratio)) * (palette.stops.length - 1);
  const index = Math.floor(position);
  if (position === index) return palette.stops[index];
  return mix(palette.stops[index], palette.stops[index + 1], position - index);
}

export type RegionColorScale = {
  minimum: number | null;
  maximum: number | null;
  start: string;
  end: string;
  stops: readonly string[];
  gradient: string;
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
      stops: palette.stops, gradient: gradient(palette.stops),
      hasNeutral: values.some(value => !valid(value)),
      color: value => valid(value) ? regionColor(palette, value / 100) : palette.empty,
    };
  }
  const positive = values.filter((value): value is number => value !== null && Number.isFinite(value) && value > 0);
  const hasNeutral = values.some(value => value === null || !Number.isFinite(value) || value <= 0);
  if (!positive.length) {
    const endpoint = values.some(value => value === 0) ? 0 : null;
    const stops = palette.stops.map(() => palette.empty);
    return { minimum: endpoint, maximum: endpoint, start: palette.empty, end: palette.empty,
      stops, gradient: gradient(stops),
      color: () => palette.empty, hasNeutral };
  }
  const minimum = Math.min(...positive), maximum = Math.max(...positive);
  const uniform = minimum === maximum;
  const midpoint = regionColor(palette, .5);
  const stops = uniform ? palette.stops.map(() => midpoint) : palette.stops;
  return {
    minimum, maximum, start: uniform ? midpoint : palette.low, end: uniform ? midpoint : palette.high,
    stops, gradient: gradient(stops),
    hasNeutral,
    color(value) {
      if (value === null || !Number.isFinite(value) || value <= 0) return palette.empty;
      return uniform ? midpoint : regionColor(palette, (value - minimum) / (maximum - minimum));
    },
  };
}
