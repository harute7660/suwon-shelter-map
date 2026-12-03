import { UiIcon } from '../../shared/UiIcon';
import { SunlightStatus } from '../sunlight/SunlightStatus';
import type { Sunlight } from '../sunlight/solar';
import './map-actions.css';

type Props = {
  sunlight: Sunlight | null;
  locationLabel: string;
  summary: string;
  resultCount: number | null;
  onLegendDock: (node: HTMLDivElement | null) => void;
  moved: boolean;
  listOpen: boolean;
  routeCount: number;
  failed: string[];
  loading: boolean;
  onRetry: () => void;
  onSearchHere: () => void;
  onToggleList: () => void;
  onShowRoutes: () => void;
  onClearRoutes: () => void;
};

export function MapActions(props: Props) {
  return <div className={`map-bottom-actions map-action-dock${props.listOpen ? ' list-is-open' : ''}`}>
    {(props.failed.length > 0 || props.loading) && <div className="dock-data-notice" role="status">
      <span>{props.failed.length ? `${props.failed.join('·')} 조회 실패` : '시설 불러오는 중…'}</span>
      {props.failed.length > 0 && <button type="button" onClick={props.onRetry}>
        <UiIcon name="refresh" />다시 시도
      </button>}
    </div>}
    <div className="dock-secondary" ref={props.onLegendDock}>
      {props.sunlight && <SunlightStatus sunlight={props.sunlight} label={props.locationLabel} />}
      {props.routeCount > 0 && <div className="dock-route-actions" role="group" aria-label="표시 중인 도보 경로">
        <button type="button" aria-label={`도보 경로 ${props.routeCount}곳 결과 보기`} onClick={props.onShowRoutes}>
          <UiIcon name="walk" /><span>경로 {props.routeCount}곳</span>
        </button>
        <button type="button" className="dock-clear-route" aria-label="경로 지우기" title="경로 지우기" onClick={props.onClearRoutes}><UiIcon name="close" /></button>
      </div>}
    </div>
    <div className="dock-primary">
      {props.moved && <button type="button" className="dock-search" aria-label="이 지도에서 검색" onClick={props.onSearchHere}><UiIcon name="refresh" /><span className="dock-full-copy">이 지도에서 검색</span><span className="dock-short-copy">여기서 검색</span></button>}
      <button type="button" className="dock-list" aria-expanded={props.listOpen}
        aria-label={props.listOpen ? '지도 보기' : `대피소·급수시설 목록, ${props.summary}`} onClick={props.onToggleList}>
        {props.listOpen ? <><UiIcon name="map" /><span>지도 보기</span></> : <>
          <svg className="dock-list-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12M3 6h.5M3 12h.5M3 18h.5" /></svg>
          <span className="dock-full-copy"><strong>대피소·급수시설 목록</strong><small>{props.summary}</small></span>
          <span className="dock-short-copy"><strong>대피소·급수 목록</strong>{props.resultCount !== null && <small>{props.resultCount}곳</small>}</span>
          <span className="dock-disclosure" aria-hidden="true"><UiIcon name="arrow" /></span>
        </>}
      </button>
    </div>
  </div>;
}
