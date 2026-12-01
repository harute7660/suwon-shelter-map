import { FacilityIcon } from '../features/facilities/CategoryFilters';
import { facilityGroups } from '../features/facilities/facilityGroups';
import { poiLabels, type PoiCategory, type PoiVisibility } from './poi';
import './originSummary.css';

const labels = { ...poiLabels, shelter: '대피소', water: '급수' };

export function OriginSummary(props: {
  shelter: number | null; water: number | null; counts: Record<PoiCategory, number> | null;
  visible: PoiVisibility; radius: string; night: boolean; onExpand: () => void;
}) {
  const groups = facilityGroups.map(({ name, kinds }) => ({
    name,
    items: kinds.flatMap(kind => {
      const count = kind === 'shelter' || kind === 'water' ? props[kind]
        : props.visible[kind] ? props.counts?.[kind] : null;
      return count == null ? [] : [{ kind, count }];
    }),
  })).filter(group => group.items.length > 0);
  if (!groups.length) return null;
  return <button type="button" className="origin-summary" data-night={props.night}
    title={`반경 ${props.radius} · 주변 시설 확대`} onClick={event => { event.stopPropagation(); props.onExpand(); }}>
    <span className="origin-radius">반경 <strong>{props.radius}</strong></span>
    {groups.map(({ name, items }) => <span key={name} className="origin-group">
      <span className="origin-group-name">{name}</span>
      <span className="origin-group-items">
        {items.map(({ kind, count }) => <span key={kind} className={`origin-count ${kind}`}>
          <FacilityIcon kind={kind} /><span>{labels[kind]}</span> <b>{count.toLocaleString('ko-KR')}</b>
        </span>)}
      </span>
    </span>)}
  </button>;
}
