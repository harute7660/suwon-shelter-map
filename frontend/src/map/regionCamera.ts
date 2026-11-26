import { MercatorCoordinate } from 'maplibre-gl';

/** Leave room for the pitched roof and its card; ground-only fitBounds ignores extrusion height. */
export function regionAltitudeMaxZoom(heightMeters: number, latitude: number, mapHeight: number, availableHeight: number, minZoom: number): number {
  if (!Number.isFinite(heightMeters) || heightMeters <= 0) return 13.5;
  const metersToUnits = MercatorCoordinate.fromLngLat([0, latitude]).meterInMercatorCoordinateUnits();
  const pixelBudget = Math.max(24, Math.min(mapHeight * .18, availableHeight * .35));
  const maximum = Math.log2(pixelBudget / (heightMeters * metersToUnits * 512));
  return Math.max(minZoom, Math.min(13.5, maximum));
}
