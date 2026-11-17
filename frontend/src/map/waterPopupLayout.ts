import { nearbyCameraPadding } from './nearbyCamera';

/** Keep the selected pin and its popup in the strip between the mobile controls and results. */
export function waterPopupLayout(width: number, height: number, controlsBottom: number, resultsTop: number) {
  if (width >= 960) return { mobile: false, padding: nearbyCameraPadding(width),
    offset: [0, 0] as [number, number], maxContentHeight: undefined };
  const bottom = Math.max(12, Math.min(height - 2, height - resultsTop + 8));
  const top = Math.max(0, Math.min(height - bottom - 1, controlsBottom + 8));
  const available = height - top - bottom;
  return { mobile: true, padding: { top, bottom, left: 20, right: 20 },
    offset: [0, Math.max(0, available / 2 - 8)] as [number, number],
    // Reserve the pin offset, popup tip/padding, and extra room for the rounded popup frame.
    maxContentHeight: Math.max(1, Math.min(240, available - 90)) };
}
