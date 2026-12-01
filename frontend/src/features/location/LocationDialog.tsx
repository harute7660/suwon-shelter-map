import { useEffect, useRef, useState } from 'react';
import type { Shelter } from '../../shared/types';
import { apiFetch } from '../../shared/api';
import { UiIcon } from '../../shared/UiIcon';
import { localPlaceSearch, searchBounds, type PlaceOption, type SearchArea } from './location';

type AreaProps = { areas: SearchArea[]; province: string; district: string; onProvince: (value: string) => void; onDistrict: (value: string) => void; prefix: string };
export function AreaFields({ areas, province, district, onProvince, onDistrict, prefix }: AreaProps) {
  const provinces = [...new Set(areas.map(a => a.province))];
  const districts = areas.filter(a => a.province === province);
  return <div className="area-fields">
    <label htmlFor={`${prefix}-province`}><span>시·도</span><select id={`${prefix}-province`} value={province} onChange={e => onProvince(e.target.value)}>
      <option value="">전국 · 지역 선택</option>{provinces.map(p => <option key={p}>{p}</option>)}
    </select></label>
    <label htmlFor={`${prefix}-district`}><span>시·군·구</span><select id={`${prefix}-district`} value={district} onChange={e => onDistrict(e.target.value)} disabled={!province || !districts.length}>
      <option value="">시·군·구 전체</option>{districts.map(a => <option key={a.district}>{a.district}</option>)}
    </select></label>
  </div>;
}

type Props = AreaProps & { shelters: Shelter[]; locating: boolean; locationError: string; onLocate: () => void; onManualInput: () => void; onChoose: (place: PlaceOption) => void; onPickMap: () => void; onClose: () => void; onExploreRegions?: () => void };
export function LocationDialog(props: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const controller = useRef<AbortController | null>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlaceOption[]>([]);
  const [busy, setBusy] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { dialog.current?.showModal(); return () => { controller.current?.abort(); }; }, []);
  useEffect(() => {
    controller.current?.abort(); setResults([]); setBusy(false); setSearched(false); setError('');
  }, [props.province, props.district, query]);
  async function search(event: React.FormEvent) {
    event.preventDefault(); if (query.trim().length < 2) return;
    controller.current?.abort(); const request = new AbortController(); controller.current = request;
    const local = localPlaceSearch(props.shelters, props.province, props.district, query);
    const bounds = searchBounds(props.areas, props.province, props.district);
    setResults(local); setBusy(true); setSearched(true); setError('');
    try {
      const remote = await apiFetch<{ items: PlaceOption[] }>('/places/search', {
        method: 'POST', signal: request.signal,
        body: JSON.stringify({ query: query.trim(), ...bounds }),
      });
      if (!request.signal.aborted) setResults([...local, ...remote.items.filter(p => !local.some(s => s.name === p.name && s.address === p.address))]);
    } catch (err) { if (!request.signal.aborted) setError(err instanceof Error ? err.message : '장소 검색에 연결하지 못했습니다.'); }
    finally { if (!request.signal.aborted) setBusy(false); }
  }
  function dismiss() {
    dialog.current?.close();
    props.onClose();
  }
  return <dialog className="location-dialog" ref={dialog} aria-labelledby="location-title" aria-describedby="location-description" onCancel={event => { event.preventDefault(); dismiss(); }}>
    <div className="dialog-heading"><h1 id="location-title">위치 설정</h1><button type="button" className="icon-button" aria-label="위치 설정 닫기" onClick={dismiss}><UiIcon name="close" /></button></div>
    <p id="location-description" className="dialog-description">위치를 정하면 가까운 시설을 찾을 수 있어요. 지도를 먼저 둘러보려면 이 창을 닫으세요.</p>
    <button className="button primary gps-start" onClick={props.onLocate} disabled={props.locating}><UiIcon name="locate" />{props.locating ? '현재 위치 확인 중…' : '현재 위치로 찾기'}</button>
    {props.locationError && <p className="inline-message" role="status">{props.locationError}</p>}
    <div className="divider"><span>또는 직접 검색</span></div>
    <form className="place-search" onSubmit={search}><label htmlFor="place-query">건물·장소 또는 도로명 주소</label>
      <div className="search-input-row"><input id="place-query" placeholder="예: 서울시청, 경기대학교, 아파트 이름" value={query} onChange={e => { props.onManualInput(); setQuery(e.target.value); }} maxLength={100} autoComplete="off" />
        <button className="button primary" type="submit" disabled={query.trim().length < 2 || busy}>{busy ? '검색 중' : '검색'}</button></div>
    </form>
    <details className="optional-area" open={!!props.province}><summary>지역으로 검색 범위 좁히기 <span>선택</span></summary><AreaFields {...props} prefix="dialog" /></details>
    {error && <p className="inline-message" role="status">{error}</p>}
    {searched && !busy && !results.length && !error && <p className="inline-message">검색 결과가 없습니다. 다른 건물명을 입력하거나 지도에서 선택해 주세요.</p>}
    {!!results.length && <div className="place-results" aria-label="건물·장소 검색 결과">{results.map(place => <button key={place.id} onClick={() => props.onChoose(place)}>
      <span className="place-result-icon"><UiIcon name="locate" /></span><span><strong>{place.name}</strong><small>{place.address}</small><em>{place.kind}</em></span><UiIcon name="arrow" />
    </button>)}</div>}
    {searched && <p className="search-credit">{props.province ? '선택 지역 주변' : '전국'} 검색 · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a> / 행정안전부 등록시설</p>}
    <button className="button secondary map-pick-button" onClick={props.onPickMap}><UiIcon name="map" />지도에서 직접 위치 선택</button>
    {props.onExploreRegions && <button type="button" className="region-skip-location" onClick={props.onExploreRegions}>위치 설정 없이 지역별 분포 보기</button>}
    <p className="privacy-note">선택한 위치는 저장하지 않습니다.</p>
  </dialog>;
}
