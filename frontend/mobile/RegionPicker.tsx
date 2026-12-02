import { useEffect, useMemo, useRef, useState } from 'react';
import { asset } from './offline';
import type { Area, Center } from './offline';

function matchingAreas(areas: Area[], query: string) {
  const limit = 30;
  const text = query.trim();
  if (!text) return areas.slice(0, limit);
  const words = text.split(/\s+/);
  const matches: Area[] = [];
  for (const area of areas) {
    if (words.every(word => area[0].includes(word))) matches.push(area);
    if (matches.length === limit) break;
  }
  return matches;
}

export function RegionPicker({ onClose, onPick }: { onClose: () => void; onPick: (center: Center) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState('');
  const [areas, setAreas] = useState<Area[] | null>(null);
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState(false);
  useEffect(() => {
    const dlg = ref.current;
    const opener = document.activeElement as HTMLElement | null;
    dlg?.showModal();
    return () => { dlg?.close(); opener?.focus(); };
  }, []);
  useEffect(() => {
    let live = true;
    setError(false);
    asset<Area[]>('areas.json').then(rows => { if (live) setAreas(rows); }).catch(() => { if (live) setError(true); });
    return () => { live = false; };
  }, [retry]);
  const matches = useMemo(() => areas ? matchingAreas(areas, query) : [], [areas, query]);
  return <dialog className="place-dialog" ref={ref} onCancel={e => { e.preventDefault(); onClose(); }} aria-labelledby="place-heading">
    <header><h2 id="place-heading">지역으로 위치 선택</h2><button onClick={onClose} aria-label="지역 선택 닫기">×</button></header>
    <label htmlFor="area-search">시·군·구 또는 행정동 이름</label>
    <input id="area-search" type="search" placeholder="예: 수원 광교1동" value={query} onChange={e => setQuery(e.target.value)} />
    <p>선택한 지역의 중심을 출발 위치로 사용해요.</p>
    {error ? <button onClick={() => setRetry(v => v + 1)}>지역 목록 다시 읽기</button> :
      !areas ? <p role="status">지역 목록 여는 중…</p> : <>
        <ul>{matches.map(area => <li key={area.join('|')}><button onClick={() => onPick({ name: area[0] + ' 중심', point: [area[1], area[2]] })}>{area[0]}<span aria-hidden="true">›</span></button></li>)}</ul>
        {!matches.length && <p role="status">일치하는 지역이 없어요. 구 또는 동 이름으로 다시 검색하세요.</p>}
      </>}
  </dialog>;
}
