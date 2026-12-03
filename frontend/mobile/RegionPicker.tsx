import { useEffect, useMemo, useRef, useState } from 'react';
import { asset } from './offline';
import type { Area, Center, Coordinates } from './offline';
import { matchingPlaces, searchTerms, type PlaceHit } from './placeSearch';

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

export function RegionPicker({ origin, onClose, onPick }: {
  origin: Coordinates; onClose: () => void; onPick: (center: Center, source: 'region' | 'temporary') => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState('');
  const [areas, setAreas] = useState<Area[] | null>(null);
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState(false);
  const [result, setResult] = useState<{ query: string; places: PlaceHit[]; failed: boolean } | null>(null);
  const searchPlaces = searchTerms(query).some(term => Array.from(term).length >= 2);
  useEffect(() => {
    if (!searchPlaces) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      matchingPlaces(query, origin, controller.signal).then(places => {
        if (!controller.signal.aborted) setResult({ query, places, failed: false });
      }).catch(() => {
        if (!controller.signal.aborted) setResult({ query, places: [], failed: true });
      });
    }, 150);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [query, origin, searchPlaces, retry]);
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
  const current = searchPlaces && result?.query === query ? result : null;
  function retrySearch() { setResult(null); setRetry(v => v + 1); }
  return <dialog className="place-dialog" ref={ref} onCancel={e => { e.preventDefault(); onClose(); }} aria-labelledby="place-heading">
    <header><h2 id="place-heading">주변 시설을 찾을 위치</h2><button onClick={onClose} aria-label="장소 검색 닫기">×</button></header>
    <label htmlFor="area-search">장소명 · 주소 · 행정구역</label>
    <input id="area-search" type="search" placeholder="경기대학교, 창룡대로, 광교1동" maxLength={100} value={query} onChange={e => setQuery(e.target.value)} />
    {searchPlaces && (!current ? <p role="status">저장된 장소를 찾고 있어요.</p> : current.failed ?
      <button onClick={retrySearch}>장소 목록 다시 읽기</button> : current.places.length > 0 && <>
        <h3>장소</h3><ul>{current.places.map(place => <li key={place.id}><button onClick={() => onPick({ name: place.name, point: place.point }, 'temporary')}>
          <span><strong>{place.name}</strong><small>{place.kind} · {place.address}</small></span><span aria-hidden="true">›</span>
        </button></li>)}</ul></>)}
    {error ? <button onClick={retrySearch}>지역 목록 다시 읽기</button> :
      !areas ? <p role="status">지역 목록 여는 중…</p> : <>
        {matches.length > 0 && <><h3>행정구역</h3><ul>{matches.map(area => <li key={area.join('|')}><button onClick={() => onPick({ name: area[0] + ' 중심', point: [area[1], area[2]] }, 'region')}>{area[0]}<span aria-hidden="true">›</span></button></li>)}</ul></>}
        {!matches.length && (!searchPlaces || (current && !current.failed && !current.places.length)) &&
          <p role="status">{searchPlaces ? '저장된 자료에 일치하는 결과가 없어요.' : '장소명이나 주소를 두 글자 이상 입력해 주세요.'}</p>}
      </>}
  </dialog>;
}
