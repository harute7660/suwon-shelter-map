import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { EmergencyTools } from '../src/features/preparedness/EmergencyTools';
import { useSunlight } from '../src/features/sunlight/useSunlight';
import { koreanTime } from '../src/features/sunlight/solar';
import { FacilityMap } from './FacilityMap';
import { RegionPicker } from './RegionPicker';
import { connected, finishOfflineNotice, getDeviceFix, needsOfflineNotice } from './device';
import { OfflineStartDialog } from './OfflineStartDialog';
import { NearbyWater, nearestWater } from './NearbyWater';
import { asset, campus, formatDistance, inBounds, KINDS, walkingLink } from './offline';
import type { Center, Coordinates, Kind, Manifest, Nearby, Shape } from './offline';
import { createNeighborhood } from './neighborhood';
import { describeMapPins, getMapPins } from './mapPins';
import { loadMapPreferences, saveMapPreferences, searchRadii } from './preferences';
import './mobile.css';
import './device.css';

const allKinds = Object.keys(KINDS) as Kind[];
const OfflineDistribution = lazy(() => import('./OfflineDistribution'));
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
  const [online, setOnline] = useState(connected);
  const [offlineNotice, setOfflineNotice] = useState(needsOfflineNotice);
  const [regionOpen, setRegionOpen] = useState(false);
  const [distributionOpen, setDistributionOpen] = useState(false);
  const [picking, setPicking] = useState(false);
  const [notice, setNotice] = useState('');
  const [locating, setLocating] = useState(false);
  const [approximate, setApproximate] = useState<Center | null>(null);
  const fixRequest = useRef<AbortController | null>(null);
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
    function sync() {
      const available = connected();
      setOnline(available);
      if (available) { finishOfflineNotice(); setOfflineNotice(false); }
    }
    function blockUnavailable(e: MouseEvent) {
      const link = e.target instanceof Element ? e.target.closest('a[href]') : null;
      if (!connected() && link instanceof HTMLAnchorElement && link.origin !== location.origin) {
        e.preventDefault();
        setNotice('외부 링크는 인터넷을 연결한 뒤 열 수 있어요.');
      }
    }
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    window.addEventListener('shelter:network', sync);
    sync();
    document.addEventListener('click', blockUnavailable, true);
    return () => {
      window.removeEventListener('online', sync); window.removeEventListener('offline', sync);
      window.removeEventListener('shelter:network', sync);
      fixRequest.current?.abort();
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

  function cancelLocation() {
    requestId.current++;
    fixRequest.current?.abort();
    fixRequest.current = null;
    setLocating(false); setApproximate(null);
  }
  function startPicking() {
    cancelLocation();
    setNotice('');
    setPicking(true);
  }
  function choose(next: Center, source: 'region' | 'temporary' = 'temporary') {
    cancelLocation();
    setPicking(false); setRegionOpen(false);
    if (manifest && !inBounds(next.point, manifest.bounds)) { setNotice('한국 내 시설 자료 범위를 벗어났어요. 다른 지역을 선택해 주세요.'); return; }
    if (source === 'region') setPrefs(previous => ({ ...previous, region: next }));
    setRestoredRegion(false);
    resetList(); setCenter(next); setNotice('');
  }
  async function locate() {
    cancelLocation();
    const id = ++requestId.current;
    const controller = new AbortController();
    fixRequest.current = controller;
    setPicking(false);
    setLocating(true); setNotice('기기 위치를 확인하고 있어요.');
    try {
      const position = await getDeviceFix(id, controller.signal);
      if (requestId.current !== id) return;
      const next: Center = { name: '기기 위치 · 오차 약 ' + Math.round(position.accuracy) + ' m', point: [position.longitude, position.latitude] };
      if (position.accuracy > Math.min(radius, 1000)) {
        setLocating(false); setApproximate(next);
        setNotice(`현재 위치의 오차가 약 ${formatDistance(position.accuracy)}예요. 이 위치를 사용할까요?`);
      } else choose(next);
    } catch (error) {
      if (requestId.current !== id) return;
      setLocating(false); setNotice(error instanceof Error ? error.message : '지도에서 직접 위치를 선택해 주세요.');
    }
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
      <button className="distribution-entry" onClick={() => setDistributionOpen(true)}>지역별 분포</button>
      <span className={'connection' + (online ? ' connected' : '')}><i/>{online ? '인터넷 연결' : '오프라인'}</span></header>
    <main className="pocket-main">
      <div className="pocket-intro"><div><p className="section-tag">{restoredRegion ? '마지막으로 본 지역' : '내 주변'}</p><h1>{center.name}</h1></div>
        {sunlight?.sunset && <span className="sun-note">일몰 <b>{koreanTime(sunlight.sunset)}</b></span>}</div>
      <div className="location-actions"><button onClick={locate} disabled={locating}>{locating ? '위치 확인 중…' : '◎ 기기 위치'}</button>
        <button onClick={() => { cancelLocation(); setNotice(''); setRegionOpen(true); }}>장소·지역 검색</button>
        <button aria-pressed={picking} onClick={() => picking ? setPicking(false) : startPicking()}>{picking ? '위치 지정 취소' : '지도에서 지정'}</button></div>
      {picking && <p className="pocket-notice">지도에서 출발할 지점을 눌러 주세요.</p>}
      {notice && <p className="pocket-notice" role="status">{notice}</p>}
      {approximate && <div className="fix-review"><button onClick={() => choose(approximate)}>이 위치 사용</button>
        <button onClick={startPicking}>지도에서 직접 지정</button></div>}
      <div className="map-paper" ref={mapRef} tabIndex={-1} role="region" aria-label="주변 시설 지도">
        <FacilityMap center={center.point} radius={radius} night={sunlight ? !sunlight.isDay : false} shapes={mapResult?.value?.shapes ?? noShapes} streets={mapResult?.value?.streets ?? null} mapPins={mapPins}
          linkedWater={linkedWater} selected={selectedId} picking={picking} onPick={selectPoint} onSelect={selectMap}/>
        <div className="map-caption">
          <span><i/> 출발 위치</span><span>검색 반경 {formatDistance(radius)} · 내장 지도</span>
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
          <p>전국 시설의 이름·주소·위치와 행정동 경계, 도로·건물 지도를 기기에 저장했습니다. 주변 시설은 가까운 24곳과 선택한 시설을 지도에 표시합니다.</p>
          <p>등록 자료로 현재 개방 여부와 이동 가능 여부는 알 수 없어요. 실제 비상시 공식 안내와 현장 통제를 따르세요.</p>
          {manifest && Object.values(manifest.sources).map(s => <p key={s.source_url}><a href={s.source_url} target="_blank" rel="noopener noreferrer">{s.provider} · {s.count.toLocaleString('ko-KR')}곳 ↗</a><br/>자료 {s.data_date ?? s.fetched_at.slice(0, 10)} · {s.license}</p>)}
          <p>전국 경계 {manifest?.boundaryDate} · 통계청 SGIS(공공누리 제1유형), 가공 vuski/admdongkor(CC BY 4.0). <a href="https://github.com/vuski/admdongkor" target="_blank" rel="noopener noreferrer">경계 출처 ↗</a></p>
          <p>도로·건물 · © OpenStreetMap contributors, ODbL 1.0. 지역마다 등록된 도로와 건물, 높이·용도 정보의 범위가 다릅니다. <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">이용 조건 ↗</a></p>
          <a href="/licenses/index.html">오픈소스·지도·글꼴 이용 조건 보기</a>
        </details>
      </footer>
    </main>
    {regionOpen && <RegionPicker origin={center.point} onClose={() => setRegionOpen(false)} onPick={choose} />}
    {distributionOpen && <Suspense fallback={<p role="status">지역별 분포 여는 중…</p>}>
      <OfflineDistribution center={center.point} night={sunlight ? !sunlight.isDay : false} onClose={() => setDistributionOpen(false)}
        onExplore={(dong, category) => {
          choose({ name: dong.properties.name + ' 중심', point: dong.properties.center }, 'region');
          setPrefs(previous => ({ ...previous, radius: 2000, kinds: [category] }));
          setDistributionOpen(false);
        }}/>
    </Suspense>}
    {offlineNotice && <OfflineStartDialog onClose={() => { finishOfflineNotice(); setOfflineNotice(false); }} />}
  </>;
}
createRoot(document.getElementById('root')!).render(<App />);
