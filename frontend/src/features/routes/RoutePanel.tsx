import { DataState } from '../../shared/DataState';
import type { Point, Resource, Shelter, WalkingRoute } from '../../shared/types';
import { selectCandidates } from './selectCandidates';

export function RoutePanel({ origin, shelters, routes, busy, error, onCompare }: {
  origin: Point; shelters: Resource<Shelter>; routes: WalkingRoute[];
  busy: boolean; error: string | null; onCompare: () => void;
}) {
  const candidates = selectCandidates(origin, shelters.data?.items ?? []);
  return <section className="feature-panel" aria-label="도보 경로 비교">
    <div className="eyebrow">01 · 도보 경로</div>
    <h2>어디까지 걸어갈 수 있을까?</h2>
    <p className="description">가까운 대피소 후보 최대 3곳의<br />도보 경로와 예상시간을 비교합니다.</p>
    <DataState resource={shelters} />
    {candidates.map((shelter, index) => {
      const route = routes.find(item => item.shelter_id === shelter.id);
      return <article className="result-row" key={shelter.id}>
        <span className={`number route-${index}`}>{index + 1}</span>
        <div><strong>{shelter.name}</strong><small>직선 {(shelter.straightDistanceM / 1000).toFixed(2)} km</small>
          {route && <small>도보 {Math.ceil(route.duration_s / 60)}분 · {Math.round(route.distance_m)} m</small>}</div>
      </article>;
    })}
    <button className="primary" disabled={!candidates.length || busy} onClick={onCompare}>
      {busy ? '경로 확인 중…' : '도보 경로 비교'}
    </button>
    {error && <p className="data-state error" role="alert">{error}</p>}
    <p className="footnote">후보는 직선거리로 추립니다. 실제 도보 시간은 TMAP 연동 후 확인할 수 있습니다.</p>
  </section>;
}
