import { useEffect, useMemo, useRef, useState } from 'react';
import { MapView, CAMPUS } from '../map/MapView';
import { useDataset, apiFetch } from '../shared/api';
import { distanceMeters } from '../shared/geo';
import type { Point, Shelter, Incident, Facility, WalkingRoute } from '../shared/types';
import { RoutePanel } from '../features/routes/RoutePanel';
import { selectCandidates } from '../features/routes/selectCandidates';
import { IncidentPanel } from '../features/incidents/IncidentPanel';
import { selectNearbyIncidents } from '../features/incidents/selectNearbyIncidents';
import { FacilityPanel } from '../features/facilities/FacilityPanel';
import { selectNearbyFacilities } from '../features/facilities/selectNearbyFacilities';

export function App() {
  const [tab, setTab] = useState(0);
  const [origin, setOrigin] = useState<Point>(CAMPUS);
  const [focusPoint, setFocusPoint] = useState<Point | null>(null);
  const [locationMessage, setLocationMessage] = useState('경기대 수원캠퍼스 부근');
  const [routes, setRoutes] = useState<WalkingRoute[]>([]);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  const shelters = useDataset<Shelter>('/shelters');
  const incidents = useDataset<Incident>('/incidents');
  const facilities = useDataset<Facility>('/facilities');
  const candidates = useMemo(() => selectCandidates(origin, shelters.data?.items ?? []), [origin, shelters.data]);
  const candidateIds = useMemo(() => candidates.map(s => s.id), [candidates]);
  const nearbyIncidents = useMemo(() => selectNearbyIncidents(incidents.data?.items ?? [], routes), [incidents.data, routes]);
  const nearbyFacilities = useMemo(() => {
    const selected = candidates.flatMap(s => selectNearbyFacilities(s.location, facilities.data?.items ?? []));
    return [...new Map(selected.map(item => [item.id, item])).values()];
  }, [candidates, facilities.data]);

  useEffect(() => {
    request.current?.abort();
    setRoutes([]); setRouteError(null); setBusy(false);
    return () => request.current?.abort();
  }, [origin, shelters.data]);

  function chooseOrigin(point: Point) {
    setOrigin(point); setLocationMessage('지도에서 선택한 출발 위치');
  }
  function reset() {
    setOrigin({ ...CAMPUS }); setFocusPoint({ ...CAMPUS }); setLocationMessage('경기대 수원캠퍼스 부근');
  }
  function locate() {
    if (!navigator.geolocation) { setLocationMessage('이 브라우저는 현재 위치를 지원하지 않습니다.'); return; }
    setLocationMessage('현재 위치 확인 중…');
    navigator.geolocation.getCurrentPosition(position => {
      const point = { longitude: position.coords.longitude, latitude: position.coords.latitude };
      setOrigin(point); setFocusPoint(point); setLocationMessage('기기에서 확인한 현재 위치');
    }, () => setLocationMessage('위치 확인 실패. 지도에서 출발 위치를 선택해 주세요.'), { timeout: 10000, maximumAge: 60000 });
  }
  async function compare() {
    request.current?.abort();
    const controller = new AbortController(); request.current = controller;
    setBusy(true); setRouteError(null);
    try {
      const result = await apiFetch<WalkingRoute[]>('/routes/compare', {
        method: 'POST', signal: controller.signal,
        body: JSON.stringify({ origin, shelter_ids: candidates.map(s => s.id) }),
      });
      if (!controller.signal.aborted) setRoutes(result);
    } catch (error) {
      if (!controller.signal.aborted) setRouteError(error instanceof Error ? error.message : '경로 조회 실패');
    } finally { if (!controller.signal.aborted) setBusy(false); }
  }

  return <div className="app-shell">
    <header className="app-header">
      <a className="brand" href="/" aria-label="대피소 비교 지도 홈"><span className="brand-icon">S</span><span>대피소<span className="brand-sub">비교 지도</span></span></a>
      <span className="header-caption">어디로 갈지, 함께 비교하다</span>
      <span className="version-badge">개발 시작 버전</span>
    </header>
    <main className="main-layout">
      <aside className="sidebar">
        <div className="intro"><div className="eyebrow">SUWON SHELTER MAP</div><h1>내 주변 대피소,<br /><em>한눈에 비교하세요.</em></h1><p>이동시간부터 주변 시설까지.</p></div>
        <div className="origin-card"><span className="origin-caption">출발 위치</span><strong>{locationMessage}</strong><small>{origin.latitude.toFixed(5)}, {origin.longitude.toFixed(5)}</small><div className="location-actions"><button onClick={locate}>◎ 내 위치</button><button onClick={reset}>경기대로 이동</button></div></div>
        <div className="tabs" role="tablist" aria-label="비교 기능">
          {['도보 경로', '도로 통제', '주변 시설'].map((label, i) => <button key={label} role="tab" id={`tab-${i}`} aria-selected={tab === i} aria-controls="feature-content" onClick={() => setTab(i)}>{label}</button>)}
        </div>
        <div id="feature-content" role="tabpanel" aria-labelledby={`tab-${tab}`}>
          {tab === 0 && <RoutePanel origin={origin} shelters={shelters} routes={routes} busy={busy} error={routeError} onCompare={compare} />}
          {tab === 1 && <IncidentPanel incidents={incidents} routes={routes} />}
          {tab === 2 && <FacilityPanel facilities={facilities} shelters={candidates} />}
        </div>
        <div className="sidebar-footer">지도 클릭으로 출발 위치를 바꿀 수 있습니다.<br />현재 위치는 서버에 자동 저장하지 않습니다.</div>
      </aside>
      <div className="map-column">
        <MapView origin={origin} focusPoint={focusPoint} onOriginChange={chooseOrigin} shelters={shelters.data?.items ?? []} candidateIds={candidateIds} routes={routes} incidents={nearbyIncidents} facilities={tab === 2 ? nearbyFacilities : []} />
        <div className="map-bottom"><span>경기대 기준 직선 <strong>{(distanceMeters(CAMPUS, origin) / 1000).toFixed(2)} km</strong></span><span>{shelters.data?.meta.status === 'ready' ? `대피소 ${shelters.data.items.length.toLocaleString('ko-KR')}곳 · 수집 ${shelters.data.meta.fetched_at ? new Date(shelters.data.meta.fetched_at).toLocaleDateString('ko-KR') : '시각 미상'}` : '대피소 데이터 수집 전'}</span></div>
      </div>
    </main>
    <footer className="app-footer">평상시 사전 비교를 위한 개발 프로젝트입니다. 실제 비상시에는 공식 대피 안내를 따라 주세요.</footer>
  </div>;
}
