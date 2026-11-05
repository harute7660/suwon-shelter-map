export function FacilityIcon({ kind }: { kind: 'shelter' | 'water' }) {
  return <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {kind === 'water' ? <path d="M12 3C9 8 5 11 5 15a7 7 0 0 0 14 0c0-4-4-7-7-12Z M9 16a3 3 0 0 0 3 3" /> : <><path d="m3 11 9-8 9 8M6 10v11h12V10" /><path d="M10 21v-7h4v7" /></>}
  </svg>;
}

export function CategoryFilters(props: { shelters: boolean; water: boolean; onShelters: (value: boolean) => void; onWater: (value: boolean) => void }) {
  return <fieldset className="facility-categories">
    <legend>지도에 표시할 시설</legend>
    <div className="category-options">
      {([{ kind: 'shelter', title: '대피소', subtitle: '민방위 지정시설', checked: props.shelters, change: props.onShelters },
        { kind: 'water', title: '비상급수시설', subtitle: '비상시 급수 자원', checked: props.water, change: props.onWater }] as const).map(c =>
        <label key={c.kind} className={`category-card ${c.kind}${c.checked ? ' active' : ''}`}>
          <input type="checkbox" checked={c.checked} onChange={e => c.change(e.target.checked)} />
          <span className="category-icon"><FacilityIcon kind={c.kind} /></span>
          <span className="category-copy"><strong>{c.title}</strong><small>{c.subtitle}</small></span>
        </label>)}
    </div>
  </fieldset>;
}
