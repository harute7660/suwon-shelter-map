import { useEffect, useId, useRef, useState } from 'react';
import type { Point, RouteDestinationKind, Shelter, WalkingRoute } from '../../shared/types';
import type { LocationChoice } from '../location/location';
import { formatDistance } from '../location/location';
import { formatWalkTime, ROUTE_COLORS } from './routeGeometry';
import { routeMarkerId } from './routeRequest';
import './walking-route-ui.css';

export type RouteDestination = { id: string; kind: RouteDestinationKind; name: string; address: string; location: Point };

// Korean particles differ by final consonant: 대피소를/대피소가, 급수시설을/급수시설이.
const KIND_TEXT: Record<RouteDestinationKind, { name: string; object: string; subject: string }> = {
  shelter: { name: '대피소', object: '대피소를', subject: '대피소가' },
  water: { name: '급수시설', object: '급수시설을', subject: '급수시설이' },
  hospital: { name: '병원', object: '병원을', subject: '병원이' },
  pharmacy: { name: '약국', object: '약국을', subject: '약국이' },
};

type Props = {
  origin: LocationChoice | null;
  destination: RouteDestination | null;
  candidates: RouteDestination[];
  locating: boolean;
  locationError: string;
  onLocate: () => void;
  onPickOrigin: () => void;
  onSelect: (destination: RouteDestination) => void;
  onClose: () => void;
  routes: WalkingRoute[];
  shelters: Shelter[];
  busy: boolean;
  error: string | null;
  completed: boolean;
  selectedRouteId: string | null;
  onFind: () => void;
  onCompare: () => void;
  onSelectRoute: (id: string) => void;
};

function WalkingIcon() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="14" cy="4" r="2" /><path d="m7 12 3-4 4 1 3 4 3 1M10 8l-1 7 4 3 1 4M9 15l-4 6M14 9l-1 5" />
  </svg>;
}

export function WalkingRouteDialog({ origin, destination, candidates, locating, locationError, onLocate, onPickOrigin, onSelect, onClose,
  routes, shelters, busy, error, completed, selectedRouteId, onFind, onCompare, onSelectRoute }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const [choosing, setChoosing] = useState(false);
  const gpsOrigin = origin?.source === 'gps' ? origin : null;
  const mapOrigin = origin?.source === 'map' ? origin : null;
  const accuracy = gpsOrigin?.accuracy;
  const result = destination ? routes.find(route => routeMarkerId(route) === `${destination.kind}:${destination.id}`) : undefined;
  const emptyMetric = busy ? '조회 중…' : error ? '조회 실패' : '조회 전';
  // Candidates follow the destination type; with no destination the dialog lists shelters.
  const text = KIND_TEXT[destination?.kind ?? candidates[0]?.kind ?? 'shelter'];

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const element = dialog.current;
    element?.showModal();
    return () => {
      element?.close();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  function selectDestination(candidate: RouteDestination) {
    onSelect(candidate);
    setChoosing(false);
  }

  return <dialog ref={dialog} className="route-ui-dialog" aria-labelledby={titleId} aria-describedby={descriptionId}
    onCancel={event => { event.preventDefault(); onClose(); }}>
    <header className="route-ui-heading">
      <span className="route-ui-walking-icon"><WalkingIcon /></span>
      <div><h2 id={titleId}>도보 길찾기</h2><p id={descriptionId}>출발지에서 {text.name}까지</p></div>
      <button type="button" className="route-ui-close" onClick={onClose} aria-label="도보 길찾기 닫기">
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15" /></svg>
      </button>
    </header>

    <div className="route-ui-body">
      <section className="route-ui-stop route-ui-origin" aria-label="출발지">
        <span className="route-ui-stop-marker" aria-hidden="true" />
        <div className="route-ui-stop-content">
          <div className="route-ui-label-row"><span className="route-ui-label">출발</span>{(gpsOrigin || mapOrigin) && <span className="route-ui-origin-badge">{mapOrigin?.regionCenter ? '지역 중심' : mapOrigin ? '직접 선택' : '기기 위치'}</span>}</div>
          <strong>{mapOrigin?.regionCenter ? mapOrigin.name : mapOrigin ? '지도에서 선택한 출발지' : gpsOrigin ? '내 현재 위치' : '출발지를 설정해 주세요'}</strong>
          {gpsOrigin ? <p>{accuracy !== undefined && Number.isFinite(accuracy)
            ? `기기 위치 · 오차 약 ${Math.round(accuracy).toLocaleString()}m` : '기기에서 확인한 위치를 출발지로 사용합니다.'}</p>
            : mapOrigin ? <p>{mapOrigin.address || `${mapOrigin.point.latitude.toFixed(5)}, ${mapOrigin.point.longitude.toFixed(5)} · 지도에서 선택`}</p>
              : <p>현재 위치를 확인하거나 지도에서 출발지를 직접 선택해 주세요.</p>}
          <div className="route-ui-origin-actions">
            <button type="button" className="route-ui-locate" disabled={locating} onClick={onLocate}>
              <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><circle cx="10" cy="10" r="5" /><circle cx="10" cy="10" r="1.5" /><path d="M10 1v3m0 12v3M1 10h3m12 0h3" /></svg>
              {locating ? '현재 위치 확인 중…' : gpsOrigin ? '현재 위치 다시 확인' : '현재 위치 확인'}
            </button>
            <button type="button" className="route-ui-locate route-ui-pick-origin" onClick={onPickOrigin}>
              <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true"><path d="m2 5 5-2 6 2 5-2v12l-5 2-6-2-5 2V5Zm5-2v12m6-10v12" /></svg>
              지도에서 출발지 선택
            </button>
          </div>
          {locating && <span className="route-ui-sr-only" role="status">현재 위치를 확인하고 있습니다.</span>}
          {locationError && <p className="route-ui-error" role="status">{locationError}</p>}
        </div>
      </section>

      <section className="route-ui-stop route-ui-destination" aria-label="도착지">
        <span className="route-ui-stop-marker" aria-hidden="true" />
        <div className="route-ui-stop-content">
          <div className="route-ui-label-row"><span className="route-ui-label">도착</span>
            {destination && candidates.length > 0 && <button type="button" className="route-ui-change" aria-expanded={choosing} onClick={() => setChoosing(value => !value)}>{choosing ? '선택 닫기' : '변경'}</button>}
          </div>
          <strong>{destination?.name ?? `${text.object} 선택해 주세요`}</strong>
          {destination && <p>{destination.address}</p>}
          {destination?.kind === 'water' && <p className="route-ui-note">등록된 비상급수시설이며 음용 가능 여부와 운영 상태는 현장 확인이 필요합니다.</p>}
          {(destination?.kind === 'hospital' || destination?.kind === 'pharmacy') && <p className="route-ui-note">상가정보 기준 위치이며 응급실 운영·진료 시간·영업 여부는 알 수 없습니다.</p>}
          {(choosing || (!destination && routes.length === 0)) && (candidates.length > 0
            ? <ul className="route-ui-candidates" aria-label={`도착할 ${text.name} 선택`}>{candidates.map(candidate => <li key={candidate.id}>
              <button type="button" onClick={() => selectDestination(candidate)} aria-pressed={destination?.id === candidate.id}>
                <span><strong>{candidate.name}</strong><small>{candidate.address}</small></span><span className="route-ui-candidate-arrow" aria-hidden="true">›</span>
              </button>
            </li>)}</ul>
            : <p className="route-ui-empty">주변 {text.subject} 없습니다. 지도에서 {text.subject} 있는 지역을 확인해 주세요.</p>)}
        </div>
      </section>

      {routes.length > 1 && <ul className="route-ui-candidates route-ui-results" aria-label="주변 대피소 도보 비교 결과">
        {routes.map((route, index) => <li key={route.shelter_id}><button type="button" aria-pressed={selectedRouteId === route.shelter_id}
          onClick={() => { onSelectRoute(route.shelter_id); setChoosing(false); }}>
          <b className="route-ui-number" style={{ backgroundColor: ROUTE_COLORS[index % ROUTE_COLORS.length] }}>{index + 1}</b>
          <span><strong>{shelters.find(item => item.id === route.shelter_id)?.name ?? '대피소'}</strong>
            <small>도보 {formatDistance(route.distance_m)} · {formatWalkTime(route.duration_s)}</small></span>
        </button></li>)}
      </ul>}
      {routes.length === 1 && !destination && <button type="button" className="route-ui-locate"
        onClick={() => onSelectRoute(routes[0].shelter_id)}>조회된 대피소 결과 선택</button>}
      <dl className="route-ui-metrics" aria-label="도보 경로 정보" aria-live="polite">
        <div><dt>도보 거리</dt><dd>{result ? formatDistance(result.distance_m) : routes.length ? '결과 선택' : emptyMetric}</dd></div>
        <div><dt>예상시간</dt><dd>{result ? formatWalkTime(result.duration_s) : routes.length ? '결과 선택' : emptyMetric}</dd></div>
      </dl>
      {error && <p className="route-ui-error" role="alert">{error}</p>}
      {busy && <p className="route-ui-note" role="status">TMAP 도보 경로를 조회하고 있습니다.</p>}
      {completed && !routes.length && <p className="route-ui-note" role="status">비교할 등록 대피소가 없습니다.</p>}
      <p className="route-ui-note">경로 제공 · TMAP<br />일반 보행 경로이며 재난 시 통제·통행 가능 여부를 보장하지 않습니다.</p>
    </div>

    <footer className="route-ui-footer">
      <button type="button" className="route-ui-submit" disabled={!origin || !destination || locating || busy} onClick={onFind}>
        <WalkingIcon />{busy ? '경로 확인 중…' : result ? `선택한 ${text.name} 경로 다시 조회` : `선택한 ${text.name} 경로 확인`}
      </button>
      <div className="route-ui-secondary-actions">
        <button type="button" className="route-ui-locate" disabled={!origin || locating || busy} onClick={onCompare}>주변 대피소 3곳 비교</button>
        {routes.length > 0 && <button type="button" className="route-ui-locate" onClick={onClose}>지도에서 경로 보기</button>}
      </div>
      <p className="route-ui-note">3곳 비교는 출발지에서 직선거리로 가까운 후보를 조회합니다.</p>
    </footer>
  </dialog>;
}
