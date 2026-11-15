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

/** Use the full compared collection, so panning the map never changes a region's shade. */
export function createRegionColorScale(values: Array<number | null>, night = false): RegionColorScale {
  const palette = regionPalette(night);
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
