import { DataState } from '../../shared/DataState';
import type { Incident, Resource, WalkingRoute } from '../../shared/types';
import { selectNearbyIncidents } from './selectNearbyIncidents';

export function IncidentPanel({ incidents, routes }: { incidents: Resource<Incident>; routes: WalkingRoute[] }) {
  const nearby = selectNearbyIncidents(incidents.data?.items ?? [], routes);
  return <section className="feature-panel" aria-label="경로 주변 통제">
    <div className="eyebrow">02 · 도로 상황</div><h2>가는 길 주변에는?</h2>
    <p className="description">도보 경로 주변 100 m 이내의<br />사고·공사·통제 정보를 함께 확인합니다.</p>
    <DataState resource={incidents} />
    {!!routes.length && nearby.map(item => <article className="result-row" key={item.id}><div>
      <strong>{item.title}</strong><small>{item.updated_at ? new Date(item.updated_at).toLocaleString('ko-KR') : '갱신 시각 미상'}</small>
    </div></article>)}
    {!routes.length && incidents.data?.meta.status === 'ready' && <p className="data-state">도보 경로를 먼저 조회하세요.</p>}
    <p className="footnote">가까운 도로의 정보이며 보행로 통행 가능 여부를 뜻하지 않습니다. 데이터가 없다고 안전한 경로는 아닙니다.</p>
  </section>;
}
