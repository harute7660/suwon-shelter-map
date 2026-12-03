import { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { EmergencyTools } from '../src/features/preparedness/EmergencyTools';
import { useSunlight } from '../src/features/sunlight/useSunlight';
import { koreanTime } from '../src/features/sunlight/solar';
import { FacilityMap } from './FacilityMap';
import { RegionPicker } from './RegionPicker';
import { NearbyWater, nearestWater } from './NearbyWater';
import { asset, campus, formatDistance, inBounds, KINDS, walkingLink } from './offline';
import type { Center, Coordinates, Kind, Manifest, Nearby, Shape } from './offline';
import { createNeighborhood } from './neighborhood';
import { describeMapPins, getMapPins } from './mapPins';
import { loadMapPreferences, saveMapPreferences, searchRadii } from './preferences';
import './mobile.css';

const allKinds = Object.keys(KINDS) as Kind[];
const noShapes: Shape[] = [];
const noFacilities: Nearby[] = [];
const readManifest = () => asset<Manifest>('manifest.json');

type Reader<T> = () => Promise<T>;
function useRead<T>(reader: Reader<T> | null, attempt = 0) {
  const [result, setResult] = useState<{ reader: Reader<T>; attempt: number; value: T | null; error: boolean }>();
  useEffect(() => {
    if (!reader) return;
    let current = true;
    reader().then(value => {
      if (current) setResult({ reader, attempt, value, error: false });
    }).catch(() => {
      if (current) setResult({ reader, attempt, value: null, error: true });
    });
    return () => { current = false; };
  }, [reader, attempt]);
  return result && result.reader === reader && result.attempt === attempt ? result : null;
}

function App() {
  const [retry, setRetry] = useState(0);
  const [prefs, setPrefs] = useState(loadMapPreferences);
  const { radius, kinds } = prefs;
  const [center, setCenter] = useState<Center>(prefs.region ?? campus);
  const [restoredRegion, setRestoredRegion] = useState(Boolean(prefs.region));
  useEffect(() => { saveMapPreferences(prefs); }, [prefs]);
  const [selectedId, setSelected] = useState<string | null>(null);
  const [showCount, setShowCount] = useState(8);
  const [online, setOnline] = useState(navigator.onLine);
  const [regionOpen, setRegionOpen] = useState(false);
  const [picking, setPicking] = useState(false);
  const [notice, setNotice] = useState('');
  const [locating, setLocating] = useState(false);
  const requestId = useRef(0);
  const detailRef = useRef<HTMLElement>(null);
  const mapRef = useRef<HTMLDivElement>(null);
  const sunlight = useSunlight({ longitude: center.point[0], latitude: center.point[1] });
  const manifestResult = useRead(readManifest, retry);
  const manifest = manifestResult?.value;
  const area = useMemo(() => manifest && createNeighborhood(manifest, center.point, radius), [manifest, center.point, radius]);
  const mapResult = useRead(area?.map ?? null);
  const reader = area?.facilitiesFor(kinds) ?? null;
  const facilities = useRead(reader);
  const rows = useMemo(() => facilities?.value?.filter(item => kinds.includes(item.row[2])) ?? noFacilities, [facilities, kinds]);
  const mapPins = useMemo(() => getMapPins(rows, selectedId), [rows, selectedId]);
  const selected = rows[mapPins.selectedIndex];
  const shelter = selected?.row[2] === 'shelter' ? selected.row : null;
  const [waterAttempt, setWaterAttempt] = useState(0);
  const waterReader = useMemo(() => shelter && manifest ? () => nearestWater(shelter, manifest.cells) : null, [shelter, manifest]);
  const waterResult = useRead(waterReader, waterAttempt);
  const linkedWater = waterResult?.value ?? null;
  const error = manifestResult?.error || mapResult?.error || facilities?.error;
  const loading = !error && (!manifest || !mapResult || (reader !== null && !facilities));

  useEffect(() => {
    function sync() { setOnline(navigator.onLine); }
    function blockUnavailable(e: MouseEvent) {
      const link = e.target instanceof Element ? e.target.closest('a[href]') : null;
      if (!navigator.onLine && link instanceof HTMLAnchorElement && link.origin !== location.origin) {
        e.preventDefault();
        setNotice('외부 링크는 인터넷을 연결한 뒤 열 수 있어요.');
      }
    }
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    document.addEventListener('click', blockUnavailable, true);
    return () => {
      window.removeEventListener('online', sync); window.removeEventListener('offline', sync);
      document.removeEventListener('click', blockUnavailable, true);
    };
  }, []);
  useEffect(() => {
    function back(e: Event) {
      const dialog = document.querySelector('dialog[open]');
      if (dialog) { e.preventDefault(); dialog.dispatchEvent(new Event('cancel', { cancelable: true })); }
      else if (picking || selectedId) { e.preventDefault(); setPicking(false); setSelected(null); }
    }
    window.addEventListener('shelter:back', back);
    return () => window.removeEventListener('shelter:back', back);
  }, [picking, selectedId]);
  function resetList() {
    setSelected(null);
    setShowCount(8);
  }

  function choose(next: Center, source: 'region' | 'temporary' = 'temporary') {
    requestId.current++;
    setLocating(false); setPicking(false); setRegionOpen(false);
    if (manifest && !inBounds(next.point, manifest.bounds)) { setNotice('한국 내 시설 자료 범위를 벗어났어요. 다른 지역을 선택해 주세요.'); return; }
    if (source === 'region') setPrefs(previous => ({ ...previous, region: next }));
    setRestoredRegion(false);
    resetList(); setCenter(next); setNotice('');
  }
  function locate() {
    if (!navigator.geolocation) { setNotice('이 환경에서는 GPS를 쓸 수 없어요. 지역을 선택해 주세요.'); return; }
    const id = ++requestId.current;
    setLocating(true); setNotice('기기 위치를 확인하고 있어요.');
    navigator.geolocation.getCurrentPosition(position => {
      if (requestId.current !== id) return;
      choose({ name: '기기 위치 · 오차 약 ' + Math.round(position.coords.accuracy) + ' m', point: [position.coords.longitude, position.coords.latitude] });
    }, () => {
      if (requestId.current !== id) return;
      setLocating(false); setNotice('위치를 확인하지 못했어요. 위치 권한을 확인하거나 지역을 직접 선택하세요.');
    }, { enableHighAccuracy: true, timeout: 13000, maximumAge: 30000 });
  }
  function toggle(kind: Kind) {
    resetList();
    setPrefs(previous => ({ ...previous, kinds: previous.kinds.includes(kind)
      ? previous.kinds.filter(k => k !== kind) : [...previous.kinds, kind] }));
  }
  function changeRadius(meters: number) {
    if (meters === radius) return;
    resetList();
    setPrefs(previous => ({ ...previous, radius: meters }));
  }
  function selectMap(id: string) { setSelected(id); requestAnimationFrame(() => detailRef.current?.scrollIntoView({ block: 'nearest' })); }
  function showOnMap(id: string) {
    setSelected(id);
    requestAnimationFrame(() => {
      mapRef.current?.focus({ preventScroll: true });
      mapRef.current?.scrollIntoView({ block: 'start' });
    });
  }
  function selectPoint(point: Coordinates) { choose({ name: '지도에서 찍은 위치', point }); }
  return <>
    <header className="pocket-header"><div><div className="app-title">대피소 찾기</div><span className="edition">휴대용 지도</span></div>
      <span className={'connection' + (online ? ' connected' : '')}><i/>{online ? '인터넷 연결' : '오프라인'}</span></header>
    <main className="pocket-main">
      <div className="pocket-intro"><div><p className="section-tag">{restoredRegion ? '마지막으로 본 지역' : '내 주변'}</p><h1>{center.name}</h1></div>
        {sunlight?.sunset && <span className="sun-note">일몰 <b>{koreanTime(sunlight.sunset)}</b></span>}</div>
      <div className="location-actions"><button onClick={locate} disabled={locating}>{locating ? '위치 확인 중…' : '◎ 기기 위치'}</button>
        <button onClick={() => { requestId.current++; setLocating(false); setNotice(''); setRegionOpen(true); }}>장소·지역 검색</button>
        <button aria-pressed={picking} onClick={() => { requestId.current++; setLocating(false); setNotice(''); setPicking(v => !v); }}>{picking ? '위치 지정 취소' : '지도에서 지정'}</button></div>
      {picking && <p className="pocket-notice">지도에서 출발할 지점을 눌러 주세요.</p>}
      {notice && <p className="pocket-notice" role="status">{notice}</p>}
      <div className="map-paper" ref={mapRef} tabIndex={-1} role="region" aria-label="주변 시설 지도">
        <FacilityMap center={center.point} radius={radius} shapes={mapResult?.value?.shapes ?? noShapes} streets={mapResult?.value?.streets ?? null} mapPins={mapPins}
          linkedWater={linkedWater} selected={selectedId} picking={picking} onPick={selectPoint} onSelect={selectMap}/>
        <div className="map-caption">
          <span><i/> 출발 위치</span><span>{mapResult?.value?.streets ? '경기대 일대 도로 포함' : '행정동 경계도'} · 내장 지도</span>
          {!error && !loading && <strong className="pin-count" role="status">{describeMapPins(rows.length, mapPins, linkedWater)}</strong>}
        </div>
      </div>
      <div className="radius-row"><span>검색 반경</span><div>{searchRadii.map(m => <button aria-pressed={radius === m} key={m} onClick={() => changeRadius(m)}>{formatDistance(m).replace('.0 ', ' ')}</button>)}</div></div>
      <div className="pocket-filters" role="group" aria-label="표시할 시설">{allKinds.map(k => <button key={k} aria-pressed={kinds.includes(k)}
        style={{ '--cat': KINDS[k][1] } as React.CSSProperties} onClick={() => toggle(k)}><i/>{KINDS[k][0]}</button>)}</div>
      {selected && <section className="place-detail" aria-label="선택한 시설" ref={detailRef}>
        <header><span>{KINDS[selected.row[2]][0]} · 직선 {formatDistance(selected.distance)}</span><button onClick={() => setSelected(null)} aria-label="선택한 시설 닫기">×</button></header>
        <h2>{selected.row[1]}</h2><p>{selected.row[5] || '등록 주소 없음'}</p>
        {shelter && <NearbyWater status={!waterResult ? 'loading' : waterResult.error ? 'error' : 'ready'}
          water={linkedWater} onRetry={() => setWaterAttempt(n => n + 1)} />}
        {selected.row[2] === 'water' && <p>음용 가능 여부는 현장 표지와 관리기관 공지를 확인하세요.</p>}
        {selected.row[6] && <p>{selected.row[6]}</p>}
        {online ? <><a href={walkingLink(center.point, selected.row)} target="_blank" rel="noopener noreferrer">카카오맵에서 도보 길찾기 ↗</a><small>누르면 출발·도착 좌표를 카카오맵에 전달합니다.</small></> : <small>도보 경로는 인터넷 연결 후 조회할 수 있어요.</small>}
      </section>}
      <section className="pocket-tools" aria-label="비상 준비"><EmergencyTools /></section>
      <section className="local-places" aria-labelledby="near-title"><header><h2 id="near-title">가까운 시설</h2><span>{loading ? '조회 중' : rows.length.toLocaleString('ko-KR') + '곳 · 직선거리순'}</span></header>
        {error ? <p role="alert">내장 자료를 읽지 못했어요. <button onClick={() => setRetry(v => v + 1)}>다시 읽기</button></p>
          : loading ? <p role="status">기기에 저장된 시설을 찾고 있어요.</p> : !rows.length ? <p>{kinds.length ? '이 반경에 등록된 시설이 없어요. 반경을 넓혀 보세요.' : '표시할 시설을 하나 이상 선택하세요.'}</p> : <>
            <ol>{rows.slice(0, showCount).map(({ row, distance }, i) => <li key={row[0]}>
              <button aria-pressed={selectedId === row[0]} onClick={() => showOnMap(row[0])}>
                <span className="row-number" style={{ color: KINDS[row[2]][1] }}>{i + 1}</span>
                <span><small>{KINDS[row[2]][0]}</small><strong>{row[1]}</strong></span><b>{formatDistance(distance)}</b>
              </button></li>)}</ol>
            {showCount < rows.length && <button className="more-places" onClick={() => setShowCount(n => n + 20)}>다음 시설 보기</button>}
          </>}
      </section>
      <footer className="pocket-footer">
        {manifest?.onlineURL && online && <a href={manifest.onlineURL} target="_blank" rel="noopener noreferrer">온라인 전체 지도 열기 ↗</a>}
        <details><summary>내장 자료 범위와 출처</summary>
          <p>시설 이름·주소·직선거리와 전국 행정동 경계가 기기에 들어 있습니다. 지도에는 가까운 시설 24곳과 선택한 시설을 표시합니다. 경기대 수원캠퍼스 주변에만 도로·보행로가 들어 있습니다.</p>
          <p>등록 자료로 현재 개방 여부와 이동 가능 여부는 알 수 없어요. 실제 비상시 공식 안내와 현장 통제를 따르세요.</p>
          {manifest && Object.values(manifest.sources).map(s => <p key={s.source_url}><a href={s.source_url} target="_blank" rel="noopener noreferrer">{s.provider} · {s.count.toLocaleString('ko-KR')}곳 ↗</a><br/>자료 {s.data_date ?? s.fetched_at.slice(0, 10)} · {s.license}</p>)}
          <p>전국 경계 {manifest?.boundaryDate} · 통계청 SGIS(공공누리 제1유형), 가공 vuski/admdongkor(CC BY 4.0). <a href="https://github.com/vuski/admdongkor" target="_blank" rel="noopener noreferrer">경계 출처 ↗</a></p>
          <p>경기대 도로 2026-12-02 · © OpenStreetMap contributors, ODbL 1.0. <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">이용 조건 ↗</a></p>
          <a href="/licenses/index.html">오픈소스·지도·글꼴 이용 조건 보기</a>
        </details>
      </footer>
    </main>
    {regionOpen && <RegionPicker origin={center.point} onClose={() => setRegionOpen(false)} onPick={choose} />}
  </>;
}
createRoot(document.getElementById('root')!).render(<App />);
