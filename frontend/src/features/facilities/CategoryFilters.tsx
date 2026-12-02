import { useId, useRef, useSyncExternalStore } from 'react';
import { poiLabels, type PoiCategory, type PoiVisibility } from '../../map/poi';
import { UiIcon } from '../../shared/UiIcon';
import { facilityGroups } from './facilityGroups';

type FacilityKind = 'shelter' | 'water' | PoiCategory;
const filterLabels = { ...poiLabels, shelter: '대피소', water: '급수시설', hospital: '병원' };
const compactQuery = '(max-width: 959px)';
function subscribeToWidth(notify: () => void) {
  const query = window.matchMedia(compactQuery);
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
}
const compactSnapshot = () => window.matchMedia(compactQuery).matches;
const desktopSnapshot = () => false;
export function FacilityIcon({ kind }: { kind: FacilityKind }) {
  return <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {kind === 'shelter' && <><path d="m3 11 9-8 9 8M6 10v11h12V10" /><path d="M10 21v-7h4v7" /></>}
    {kind === 'water' && <path d="M12 3C9 8 5 11 5 15a7 7 0 0 0 14 0c0-4-4-7-7-12Z M9 16a3 3 0 0 0 3 3" />}
    {kind === 'fuel' && <path d="M4 21V4h10v17M2 21h14M4 10h10M14 12h2a2 2 0 0 1 2 2v3a2 2 0 0 0 4 0V8l-4-4M19 5v4h3" />}
    {kind === 'convenience' && <path d="M4 10v11h16V10M3 10l2-7h14l2 7M3 10q3 5 6 0 3 5 6 0 3 5 6 0M10 21v-7h5v7" />}
    {kind === 'supermarket' && <><path d="M2 3h3l3 13h11l3-9H6M9 7V3M16 7V3" /><circle cx="9" cy="21" r="1" /><circle cx="18" cy="21" r="1" /></>}
    {kind === 'pharmacy' && <path d="M10.5 20.5a6 6 0 0 1-8.5-8.5l10-10a6 6 0 0 1 8.5 8.5Zm-2-12 7 7" />}
    {kind === 'hospital' && <path d="M5 21V3h14v18M3 21h18M9 21v-5h6v5M9 7h1m4 0h1M9 11h1m4 0h1" />}
  </svg>;
}

export function CategoryFilters(props: { shelters: boolean; water: boolean; pois: PoiVisibility;
  onShelters: (value: boolean) => void; onWater: (value: boolean) => void; onPoi: (kind: PoiCategory, value: boolean) => void;
  onDirections: () => void }) {
  const compact = useSyncExternalStore(subscribeToWidth, compactSnapshot, desktopSnapshot);
  const sheet = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const checked = { ...props.pois, shelter: props.shelters, water: props.water };
  const count = Object.values(checked).filter(Boolean).length;
  function toggle(kind: FacilityKind, value: boolean) {
    if (kind === 'shelter') props.onShelters(value);
    else if (kind === 'water') props.onWater(value);
    else props.onPoi(kind, value);
  }
  const groups = facilityGroups.map(group => <div key={group.name} className={`category-group ${group.style}`} role="group" aria-label={group.name}>
      <span className="category-group-title">{group.name}</span>
      <div className="category-options">{group.kinds.map(kind =>
        <label key={kind} className={`category-card ${kind}${checked[kind] ? ' active' : ''}`}>
          <input type="checkbox" aria-label={kind === 'water' ? '비상급수시설' : filterLabels[kind]} checked={checked[kind]} onChange={e => toggle(kind, e.target.checked)} />
          <span className="category-icon"><FacilityIcon kind={kind} /></span>
          <span className="category-copy"><strong>{filterLabels[kind]}</strong></span>
        </label>)}
      </div>
    </div>);
  if (compact) return <>
    <div className="mobile-map-shortcuts">
      <button type="button" aria-haspopup="dialog" onClick={() => sheet.current?.showModal()}>
        <UiIcon name="filter" />시설 선택 <span className="mobile-filter-count">{count}</span>
      </button>
      <button type="button" aria-haspopup="dialog" onClick={props.onDirections}><UiIcon name="walk" />도보 길찾기</button>
    </div>
    <dialog ref={sheet} className="facility-sheet" aria-labelledby={heading}
      onClick={event => { if (event.target === event.currentTarget) sheet.current?.close(); }}>
      <div className="facility-sheet-body">
        <header><h2 id={heading}>지도에 표시할 시설</h2>
          <button type="button" aria-label="시설 선택 닫기" onClick={() => sheet.current?.close()}><UiIcon name="close" /></button>
        </header>
        {groups}
        <button type="button" className="sheet-done" onClick={() => sheet.current?.close()}>지도 보기 · {count}개 선택</button>
      </div>
    </dialog>
  </>;
  return <fieldset className="facility-categories">
    <legend>지도에 표시할 시설 <span className="filter-count">{count}개 선택</span></legend>
    {groups}
    <button type="button" className="category-directions" onClick={props.onDirections} aria-haspopup="dialog">
      <UiIcon name="walk" />
      <span>도보 길찾기</span><span className="directions-chevron"><UiIcon name="arrow" /></span>
    </button>
  </fieldset>;
}
