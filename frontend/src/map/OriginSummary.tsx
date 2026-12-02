import { useState } from 'react';
import { FacilityIcon } from '../features/facilities/CategoryFilters';
import { facilityGroups } from '../features/facilities/facilityGroups';
import { poiLabels, type PoiCategory, type PoiVisibility } from './poi';
import './originSummary.css';

const labels = { ...poiLabels, shelter: '대피소', water: '급수' };

export function OriginSummary(props: {
  shelter: number | null; water: number | null; counts: Record<PoiCategory, number> | null;
  visible: PoiVisibility; radius: string; night: boolean; regionName?: string; onExpand: () => void;
}) {
  const [open, setOpen] = useState(() => window.matchMedia('(min-width: 960px)').matches);
  const groups = facilityGroups.map(({ name, kinds }) => ({
    name,
    items: kinds.flatMap(kind => {
      const count = kind === 'shelter' || kind === 'water' ? props[kind]
        : props.visible[kind] ? props.counts?.[kind] : null;
      return count == null ? [] : [{ kind, count }];
    }),
  })).filter(group => group.items.length > 0);
  if (!groups.length && !props.regionName) return null;
  return <aside className="origin-summary" data-night={props.night} aria-label="검색 반경 시설 요약">
    {props.regionName && <strong className="origin-summary-place">{props.regionName}</strong>}
    {groups.length > 0 && <>
      <button className="origin-summary-toggle" type="button" aria-expanded={open} aria-controls="origin-summary-details"
        aria-label={open ? '시설 요약 접기' : '시설 요약 펼치기'} onClick={() => setOpen(!open)}>
        <span>시설 요약</span><span className="origin-radius">반경 <strong>{props.radius}</strong></span>
        <span className="origin-chevron" aria-hidden="true" />
      </button>
      <div id="origin-summary-details" hidden={!open}>
        {groups.map(({ name, items }) => <div key={name} className="origin-group">
          <span className="origin-group-name">{name}</span>
          <span className="origin-group-items">
            {items.map(({ kind, count }) => <span key={kind} className={`origin-count ${kind}`}>
              <FacilityIcon kind={kind} /><span>{labels[kind]}</span> <b>{count.toLocaleString('ko-KR')}</b>
            </span>)}
          </span>
        </div>)}
        <button type="button" className="origin-summary-zoom" onClick={props.onExpand}>주변 시설 확대 <span aria-hidden="true">↗</span></button>
      </div>
    </>}
  </aside>;
}
