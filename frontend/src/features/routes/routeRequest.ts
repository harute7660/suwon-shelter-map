import { apiFetch } from '../../shared/api';
import type { components } from '../../shared/api.generated';
import type { Point, WalkingRoute } from '../../shared/types';

export async function requestWalkingRoutes(origin: Point, destinationId: string | null, signal: AbortSignal): Promise<WalkingRoute[]> {
  if (destinationId === null) {
    return apiFetch<WalkingRoute[]>('/routes/compare', {
      method: 'POST', body: JSON.stringify({ origin }), signal,
    });
  }
  const result = await apiFetch<components['schemas']['DestinationRoute']>('/routes/directions', {
    method: 'POST', body: JSON.stringify({ origin, destination_type: 'shelter', destination_id: destinationId }), signal,
  });
  if (result.destination_id !== destinationId || result.destination_category !== 'shelter') {
    throw new Error('선택한 대피소와 경로의 목적지가 다릅니다. 다시 조회해 주세요.');
  }
  return [{ shelter_id: result.destination_id, distance_m: result.distance_m, duration_s: result.duration_s, path: result.path }];
}
