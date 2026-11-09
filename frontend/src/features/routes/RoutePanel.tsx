import type { CSSProperties } from 'react';
import type { Shelter, WalkingRoute } from '../../shared/types';
import { ROUTE_COLORS, formatWalkTime } from './routeGeometry';
import { formatDistance } from '../location/location';

export function RoutePanel({ shelters, routes, busy, error, hasOrigin, completed, selectedId, onCompare, onSelect, onClear }: {
  shelters: Shelter[]; routes: WalkingRoute[]; busy: boolean; error: string | null;
  hasOrigin: boolean; completed: boolean; selectedId: string | null;
  onCompare: () => void; onSelect: (id: string | null) => void; onClear: () => void;
}) {
  const byId = new Map(shelters.map(s => [s.id, s]));
  return <section className="walking-panel" aria-label="대피소 도보 경로 비교">
    <div className="walking-intro"><span className="walking-badge">WALK · 최대 3곳</span>
      <h2>가까운 대피소, 걸어서 얼마나?</h2>
      <p>선택한 출발점에서 가까운 대피소의<br />도보 거리와 예상 시간을 함께 확인하세요.</p></div>
    <button className="walking-compare" disabled={busy || !hasOrigin} onClick={onCompare}>
      {busy ? '도보 경로 확인 중…' : routes.length ? '도보 경로 다시 비교' : '도보 경로 비교'}<span aria-hidden="true">↗</span>
    </button>
    {!hasOrigin && <p className="walking-note">먼저 현재 위치 또는 출발할 장소를 설정해 주세요.</p>}
    {busy && <p className="walking-note" role="status">대피소별 경로를 조회하고 있습니다. 잠시 기다려 주세요.</p>}
    {error && <p className="walking-error" role="alert">{error}</p>}
    {completed && !busy && !error && !routes.length && <p className="walking-note" role="status">등록된 대피소가 없어 경로를 비교할 수 없습니다.</p>}
    {routes.length > 0 && <><div className="walking-results-heading"><strong>주변 대피소 {routes.length}곳</strong>
      <button onClick={() => onSelect(null)} aria-pressed={selectedId === null}>전체 경로</button></div>
      <div className="walking-results">{routes.map((route, index) => {
        const shelter = byId.get(route.shelter_id);
        return <button key={route.shelter_id} className={`walking-card${selectedId === route.shelter_id ? ' is-active' : ''}`}
          style={{ '--route-color': ROUTE_COLORS[index % ROUTE_COLORS.length] } as CSSProperties}
          aria-pressed={selectedId === route.shelter_id} onClick={() => onSelect(route.shelter_id)}>
          <span className="walking-number">{index + 1}</span><span className="walking-card-copy">
            <strong>{shelter?.name ?? '대피소'}</strong><small>{shelter?.address ?? '주소 정보를 불러오지 못했습니다.'}</small>
            <span className="walking-metrics"><b>{formatWalkTime(route.duration_s)}</b><span>도보 {formatDistance(route.distance_m)}</span></span>
          </span><span className="walking-arrow" aria-hidden="true">›</span>
        </button>;
      })}</div><div className="walking-result-footer"><span>경로 제공 · TMAP</span><button onClick={onClear}>경로 지우기</button></div></>}
    <p className="walking-note walking-disclaimer">후보는 직선거리순으로 선정하며 시설 검색 반경과 별도로 조회합니다. 예상 시간은 일반 보행 기준이며, 현장 통행·개방 여부는 확인이 필요합니다.</p>
  </section>;
}
