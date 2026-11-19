import type { WaterShelterFeature } from '../features/distribution/types';

export function waterPairBounds(shelter: WaterShelterFeature): [[number, number], [number, number]] {
  const a = shelter.geometry.coordinates, b = shelter.properties.nearest_water_coordinates ?? a;
  return [[Math.min(a[0], b[0]), Math.min(a[1], b[1])], [Math.max(a[0], b[0]), Math.max(a[1], b[1])]];
}

/** Reserve the actual controls, results and detail-card rectangles, not a pin-anchored popup. */
export function waterPairPadding(width: number, height: number, controlsBottom: number, resultsTop: number, cardTop: number, controlsRight = 352) {
  // Short, landscape side panels have more room beside the controls than below them.
  const besideControls = width >= 640;
  const gutter = width >= 960 ? 112 : 86;
  const left = besideControls ? controlsRight + gutter : Math.min(96, width / 4);
  const top = besideControls ? 90 : Math.max(74, controlsBottom + 90);
  const bottom = Math.max(65, height - Math.min(resultsTop, cardTop) + 40);
  return { left, right: besideControls ? gutter : left, top: Math.min(top, Math.max(1, height - bottom - 80)), bottom };
}
