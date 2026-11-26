import { apiFetch } from '../../shared/api';
import type { components } from '../../shared/api.generated';
import type { Point, WalkingRoute } from '../../shared/types';

export type RouteDestinationKind = 'shelter' | 'water';
export type RouteTarget = { id: string; kind: RouteDestinationKind };

export async function requestWalkingRoutes(origin: Point, target: RouteTarget | null, signal: AbortSignal): Promise<WalkingRoute[]> {
  if (target === null) {
    return apiFetch<WalkingRoute[]>('/routes/compare', {
      method: 'POST', body: JSON.stringify({ origin }), signal,
    });
  }
  // Water facilities live in the facilities snapshot, so the server looks them up as "facility".
  const destinationType = target.kind === 'shelter' ? 'shelter' : 'facility';
  const result = await apiFetch<components['schemas']['DestinationRoute']>('/routes/directions', {
    method: 'POST', body: JSON.stringify({ origin, destination_type: destinationType, destination_id: target.id }), signal,
  });
  if (result.destination_id !== target.id || result.destination_category !== target.kind) {
    throw new Error('선택한 목적지와 경로의 목적지가 다릅니다. 다시 조회해 주세요.');
  }
  return [{ shelter_id: result.destination_id, distance_m: result.distance_m, duration_s: result.duration_s, path: result.path }];
}
