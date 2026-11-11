import type { PoiCategory, PoiVisibility } from '../../map/poi';
import { UiIcon } from '../../shared/UiIcon';

type FacilityKind = 'shelter' | 'water' | PoiCategory;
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
  const groups = [
    { name: '생존', style: 'survival', items: [
      { kind: 'shelter', title: '대피소', checked: props.shelters, change: props.onShelters },
      { kind: 'water', title: '비상급수시설', checked: props.water, change: props.onWater },
      { kind: 'fuel', title: '주유소', checked: props.pois.fuel, change: (v: boolean) => props.onPoi('fuel', v) },
    ] },
    { name: '생활', style: 'daily', items: [
      { kind: 'convenience', title: '편의점', checked: props.pois.convenience, change: (v: boolean) => props.onPoi('convenience', v) },
      { kind: 'supermarket', title: '마트', checked: props.pois.supermarket, change: (v: boolean) => props.onPoi('supermarket', v) },
    ] },
    { name: '의료', style: 'medical', items: [
      { kind: 'hospital', title: '병원', checked: props.pois.hospital, change: (v: boolean) => props.onPoi('hospital', v) },
      { kind: 'pharmacy', title: '약국', checked: props.pois.pharmacy, change: (v: boolean) => props.onPoi('pharmacy', v) },
    ] },
  ] as const;
  return <fieldset className="facility-categories">
    <legend>지도에 표시할 시설 <span className="filter-count">{Number(props.shelters) + Number(props.water) + Object.values(props.pois).filter(Boolean).length}개 선택</span></legend>
    {groups.map(group => <div key={group.name} className={`category-group ${group.style}`} role="group" aria-label={group.name}>
      <span className="category-group-title">{group.name}</span>
      <div className="category-options">{group.items.map(c =>
        <label key={c.kind} className={`category-card ${c.kind}${c.checked ? ' active' : ''}`}>
          <input type="checkbox" aria-label={c.title} checked={c.checked} onChange={e => c.change(e.target.checked)} />
          <span className="category-icon"><FacilityIcon kind={c.kind} /></span>
          <span className="category-copy"><strong>{c.kind === 'water' ? '급수시설' : c.title}</strong></span>
        </label>)}
      </div>
    </div>)}
    <button type="button" className="category-directions" onClick={props.onDirections} aria-haspopup="dialog">
      <UiIcon name="walk" />
      <span>도보 길찾기</span><span className="directions-chevron"><UiIcon name="arrow" /></span>
    </button>
  </fieldset>;
}
