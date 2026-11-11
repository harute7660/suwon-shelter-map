import { useEffect, useId, useRef, useState } from 'react';
import type { Point } from '../../shared/types';
import type { LocationChoice } from '../location/location';
import './walking-route-ui.css';

export type RouteDestination = { id: string; name: string; address: string; location: Point };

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
};

function WalkingIcon() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="14" cy="4" r="2" /><path d="m7 12 3-4 4 1 3 4 3 1M10 8l-1 7 4 3 1 4M9 15l-4 6M14 9l-1 5" />
  </svg>;
}

export function WalkingRouteDialog({ origin, destination, candidates, locating, locationError, onLocate, onPickOrigin, onSelect, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const [choosing, setChoosing] = useState(false);
  const gpsOrigin = origin?.source === 'gps' ? origin : null;
  const mapOrigin = origin?.source === 'map' ? origin : null;
  const accuracy = gpsOrigin?.accuracy;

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
      <div><h2 id={titleId}>도보 길찾기</h2><p id={descriptionId}>출발지에서 대피소까지</p></div>
      <button type="button" className="route-ui-close" onClick={onClose} aria-label="도보 길찾기 닫기">
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15" /></svg>
      </button>
    </header>

    <div className="route-ui-body">
      <section className="route-ui-stop route-ui-origin" aria-label="출발지">
        <span className="route-ui-stop-marker" aria-hidden="true" />
        <div className="route-ui-stop-content">
          <div className="route-ui-label-row"><span className="route-ui-label">출발</span>{(gpsOrigin || mapOrigin) && <span className="route-ui-origin-badge">{mapOrigin ? '직접 선택' : '기기 위치'}</span>}</div>
          <strong>{mapOrigin ? '지도에서 선택한 출발지' : gpsOrigin ? '내 현재 위치' : '출발지를 설정해 주세요'}</strong>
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
          <strong>{destination?.name ?? '대피소를 선택해 주세요'}</strong>
          {destination && <p>{destination.address}</p>}
          {(!destination || choosing) && (candidates.length > 0
            ? <ul className="route-ui-candidates" aria-label="도착할 대피소 선택">{candidates.map(candidate => <li key={candidate.id}>
              <button type="button" onClick={() => selectDestination(candidate)} aria-pressed={destination?.id === candidate.id}>
                <span><strong>{candidate.name}</strong><small>{candidate.address}</small></span><span className="route-ui-candidate-arrow" aria-hidden="true">›</span>
              </button>
            </li>)}</ul>
            : <p className="route-ui-empty">주변 대피소가 없습니다. 지도에서 대피소가 있는 지역을 확인해 주세요.</p>)}
        </div>
      </section>

      <dl className="route-ui-metrics" aria-label="도보 경로 정보">
        <div><dt>도보 거리</dt><dd>연동 대기</dd></div>
        <div><dt>예상시간</dt><dd>연동 대기</dd></div>
      </dl>
      <p className="route-ui-note">도보 거리와 예상시간은 경로 서비스 연결 후 표시됩니다.</p>
    </div>

    <footer className="route-ui-footer"><button type="button" disabled className="route-ui-pending"><WalkingIcon />경로 연결 준비 중</button></footer>
  </dialog>;
}
