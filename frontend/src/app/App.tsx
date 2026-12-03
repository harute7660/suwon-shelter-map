import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CategoryFilters, FacilityIcon } from '../features/facilities/CategoryFilters';
import { nearbyPlaces, type NearbyPlace } from '../features/facilities/nearbyPlaces';
import { WalkingRouteDialog, type RouteDestination } from '../features/routes/WalkingRouteDialog';
import { useWalkingRoutes } from '../features/routes/useWalkingRoutes';
import { useSunlight } from '../features/sunlight/useSunlight';
import { MapActions } from '../features/map-controls/MapActions';
import { DrawerHandle } from '../features/map-controls/DrawerHandle';
import type { MapPoi, PoiVisibility } from '../map/poi';
import { MapView, type MapFocus } from '../map/MapView';
import { useDataset } from '../shared/api';
import type { Facility, Point, Shelter } from '../shared/types';
import { distanceMeters } from '../shared/geo';
import { UiIcon } from '../shared/UiIcon';
import { AreaFields, LocationDialog } from '../features/location/LocationDialog';
import { buildSearchAreas, deviceLocation, formatDistance, isSupportedLocation, SEOUL, type LocationChoice, type PlaceOption } from '../features/location/location';
import { useDistribution } from '../features/distribution/useDistribution';
import { DistributionPanel } from '../features/distribution/DistributionPanel';
import type { RegionCategory, RegionFeature, RegionMapState } from '../features/distribution/types';

export function App() {
  const walking = useWalkingRoutes();
  const clearRoutes = walking.clear;
  const facilities = useDataset<Facility>('/facilities');
  const [showShelters, setShowShelters] = useState(true);
  const [showWater, setShowWater] = useState(true);
  const [pois, setPois] = useState<PoiVisibility>({ fuel: true, convenience: true, supermarket: true, pharmacy: true, hospital: true });
  const shelters = useDataset<Shelter>('/shelters');
  const all = useMemo(() => shelters.data?.items ?? [], [shelters.data]);
  const areas = useMemo(() => buildSearchAreas(all), [all]);
  const [location, setLocation] = useState<LocationChoice | null>(null);
  const [mapMode, setMapMode] = useState<'nearby' | 'regions'>('nearby');
  const [dialogOpen, setDialogOpen] = useState(true);
  const locationButton = useRef<HTMLButtonElement>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState('');
  const [province, setProvince] = useState('');
  const [district, setDistrict] = useState('');
  const [radiusM, setRadiusM] = useState(2000);
  const [focus, setFocus] = useState<MapFocus | null>(null);
  const [center, setCenter] = useState<Point>(SEOUL);
  const [picking, setPicking] = useState(false);
  const [draft, setDraft] = useState<Point | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const [legendDock, setLegendDock] = useState<HTMLDivElement | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [visibleRows, setVisibleRows] = useState(10);
  const [routeOpen, setRouteOpen] = useState(false);
  const [routePicking, setRoutePicking] = useState(false);
  const [routeDestination, setRouteDestination] = useState<RouteDestination | null>(null);
  const [routeOrigin, setRouteOrigin] = useState<LocationChoice | null>(null);
  const [routeLocating, setRouteLocating] = useState(false);
  const [routeLocationError, setRouteLocationError] = useState('');
  const routeLocationRequest = useRef(0);
  const requestId = useRef(0);
  const nearby = useMemo(() => nearbyPlaces(all, facilities.data?.items ?? [], location?.point ?? null, radiusM, showShelters, showWater), [all, facilities.data, location, radiusM, showShelters, showWater]);
  // Destination IDs remain backend IDs; prefixed IDs are for map markers only.
  // "Change destination" offers places of the same type as the chosen destination.
  // Hospitals/pharmacies get no candidates here: their list lives in MapView, so only the clicked one is offered.
  const routeKind = routeDestination?.kind ?? 'shelter';
  const routeCandidates = useMemo(() => {
    if (!routeOpen || (routeKind !== 'water' && routeKind !== 'shelter')) return [];
    const origin = routeOrigin?.point ?? location?.point ?? null;
    return nearbyPlaces(all, facilities.data?.items ?? [], origin, radiusM,
      routeKind === 'shelter', routeKind === 'water').items.map(toRouteDestination);
  }, [routeOpen, all, facilities.data, routeOrigin, location, radiusM, routeKind]);
  function openDirections(place?: NearbyPlace) {
    const target = place ?? nearby.items.find(item => item.id === selectedId);
    startDirections(target ? toRouteDestination(target) : null);
  }
  function openPoiDirections(poi: MapPoi) {
    // MapView only offers this for catalog hospitals/pharmacies, which always carry an ID.
    if (!poi.id || (poi.category !== 'hospital' && poi.category !== 'pharmacy')) return;
    startDirections({ id: poi.id, kind: poi.category, name: poi.name, address: poi.address ?? '', location: poi.location });
  }
  function startDirections(destination: RouteDestination | null) {
    clearRoutes();
    setRouteDestination(destination);
    setRouteOrigin(location?.source === 'gps' || location?.source === 'map' ? location : null);
    setRouteLocationError(''); setRouteLocating(false); setRouteOpen(true); setListOpen(false);
  }
  function closeDirections() {
    routeLocationRequest.current += 1;
    walking.cancel();
    setRouteLocating(false); setRouteOpen(false);
  }
  function pickRouteOrigin() {
    clearRoutes();
    // Switching to manual selection must invalidate any pending device position.
    routeLocationRequest.current += 1;
    requestId.current += 1;
    setRouteLocating(false); setLocating(false); setRouteLocationError(''); setLocationError('');
    setRouteOpen(false); setDialogOpen(false); setRoutePicking(true); setPicking(true);
    setDraft(null); setSelectedId(null); setListOpen(false);
    const point = routeOrigin?.point ?? location?.point;
    if (point) setFocus({ point, zoom: 16 });
  }
  function confirmPickedLocation() {
    if (!draft) return;
    if (!routePicking) { chooseMapPoint(draft, '지도에서 선택한 위치'); return; }
    const choice: LocationChoice = { point: draft, name: '지도에서 선택한 출발지',
      address: `${draft.latitude.toFixed(5)}, ${draft.longitude.toFixed(5)} · 직접 선택`, source: 'map' };
    chooseLocation(choice);
    setRouteOrigin(choice); setRoutePicking(false); setRouteOpen(true);
  }
  async function locateRouteOrigin() {
    clearRoutes(); setRouteOrigin(null);
    const id = ++routeLocationRequest.current;
    setRouteLocating(true); setRouteLocationError('');
    try {
      const choice = await deviceLocation(navigator.geolocation);
      if (id === routeLocationRequest.current) setRouteOrigin(choice);
    } catch {
      if (id === routeLocationRequest.current) setRouteLocationError('현재 위치를 확인하지 못했습니다. 지도에서 출발지를 직접 선택할 수 있어요.');
    } finally {
      if (id === routeLocationRequest.current) setRouteLocating(false);
    }
  }
  useEffect(() => () => {
    requestId.current += 1;
    routeLocationRequest.current += 1;
  }, []);
  const chooseLocation = useCallback((choice: LocationChoice) => {
    setMapMode('nearby');
    clearRoutes(); setRouteOrigin(null);
    requestId.current += 1; setLocating(false); setLocationError('');
    setLocation(choice); setDialogOpen(false); setPicking(false); setDraft(null);
    setSelectedId(null); setVisibleRows(10); setListOpen(false);
    setFocus({ point: choice.point, zoom: 14 });
  }, [clearRoutes]);
  const exploreRegion = useCallback((feature: RegionFeature, category: RegionCategory) => {
    const [longitude, latitude] = feature.properties.center;
    setRadiusM(2000);
    if (category === 'shelter') setShowShelters(true);
    else if (category === 'water') setShowWater(true);
    else setPois(current => ({ ...current, [category]: true }));
    chooseLocation({ point: { longitude, latitude }, source: 'map', regionCenter: true, name: `${feature.properties.name} 중심`,
      address: `${feature.properties.parent_name} ${feature.properties.name}` });
  }, [chooseLocation]);
  const distribution = useDistribution(mapMode === 'regions', location?.point ?? null, exploreRegion);
  // Region browsing also follows local daylight when location permission was skipped.
  const regionCenter = distribution.selected?.properties.center ?? distribution.parent?.properties.center
    ?? distribution.collection.features[0]?.properties.center;
  const sunlight = useSunlight(location?.point ?? (mapMode === 'regions'
    ? regionCenter ? { longitude: regionCenter[0], latitude: regionCenter[1] } : SEOUL : null));
  const regionNight = sunlight ? !sunlight.isDay : false;
  const regionMap: RegionMapState | null = useMemo(() => mapMode === 'regions' ? {
    collection: distribution.collection, category: distribution.category, metric: distribution.metric,
    selectedCode: distribution.selected?.properties.code ?? null, threeD: distribution.threeD, night: regionNight,
    waterShelters: distribution.waterShelters, selectedWaterShelterId: distribution.selectedWaterShelterId,
    onSelectWaterShelter: distribution.onSelectWaterShelter, onClearWaterShelter: distribution.onClearWaterShelter,
    focusRegion: distribution.waterDetail ? distribution.selected : null,
    waterDetail: distribution.waterDetail,
    onSelect: distribution.onSelect, onToggle3D: () => distribution.setThreeD(value => !value),
  } : null, [mapMode, distribution.collection, distribution.category, distribution.metric, distribution.selected,
    distribution.threeD, distribution.onSelect, distribution.setThreeD, regionNight, distribution.waterShelters,
    distribution.selectedWaterShelterId, distribution.onSelectWaterShelter, distribution.onClearWaterShelter, distribution.waterDetail]);
  const locate = useCallback(async () => {
    const id = ++requestId.current; setLocating(true); setLocationError('');
    try {
      const choice = await deviceLocation(navigator.geolocation);
      if (id === requestId.current) chooseLocation(choice);
    } catch (error) {
      if (id === requestId.current) { setLocationError(error instanceof Error ? error.message : '현재 위치를 확인하지 못했습니다.'); setDialogOpen(true); }
    } finally { if (id === requestId.current) setLocating(false); }
  }, [chooseLocation]);
  function closeLocationDialog() {
    requestId.current += 1;
    setLocating(false); setLocationError(''); setDialogOpen(false);
    setPicking(false); setDraft(null);
    if (document.activeElement === document.body) locationButton.current?.focus();
  }
  function changeProvince(value: string) { requestId.current += 1; setLocating(false); setProvince(value); setDistrict(''); }
  function changeDistrict(value: string) {
    requestId.current += 1; setLocating(false); setDistrict(value);
    const area = areas.find(a => a.province === province && a.district === value);
    if (area) setFocus({ point: area.center, zoom: 11.5 });
  }
  function choosePlace(place: PlaceOption) {
    chooseLocation({ point: place.location, name: place.name, address: place.address, source: 'search' });
  }
  function startPicking() {
    setMapMode('nearby');
    clearRoutes();
    requestId.current += 1; setLocating(false); setLocationError(''); setDraft(null); setSelectedId(null);
    setRoutePicking(false); setPicking(true); setDialogOpen(false); setListOpen(false);
  }
  function pickPoint(point: Point) {
    if (!isSupportedLocation(point)) { setLocationError('대한민국 주변에서 위치를 선택해 주세요.'); return; }
    setLocationError(''); setDraft(point);
  }
  function chooseMapPoint(point: Point, name: string) {
    if (!isSupportedLocation(point)) { setLocationError('대한민국 주변에서 위치를 선택해 주세요.'); setDialogOpen(true); return; }
    chooseLocation({ point, name, address: `${point.latitude.toFixed(5)}, ${point.longitude.toFixed(5)} · 지도에서 선택`, source: 'map' });
  }
  function selectShelter(id: string) {
    const shelter = nearby.items.find(s => s.id === id); if (!shelter) return;
    setSelectedId(id); setListOpen(false); setFocus({ point: shelter.location, zoom: 16 });
  }
  function cancelPicking() {
    setPicking(false); setDraft(null); setLocationError('');
    if (routePicking) {
      setRoutePicking(false); setRouteOpen(true);
      const point = routeOrigin?.point ?? location?.point;
      if (point) setFocus({ point, zoom: 14 });
      return;
    }
    if (location) setFocus({ point: location.point, zoom: 14 }); else setDialogOpen(true);
  }
  function selectDestination(destination: RouteDestination) {
    clearRoutes(); setRouteDestination(destination);
  }
  function findRoute(compare = false) {
    if (!routeOrigin || routeLocating || walking.busy || (!compare && !routeDestination)) return;
    if (compare) setRouteDestination(null);
    void walking.find(routeOrigin.point, compare ? null : { id: routeDestination!.id, kind: routeDestination!.kind });
  }
  function selectRoute(id: string) {
    // A single-destination route (shelter or water) is already the chosen destination.
    if (routeDestination?.id === id) { walking.setSelectedId(id); return; }
    // Comparison results are always shelters.
    const shelter = all.find(item => item.id === id);
    if (!shelter) return;
    walking.setSelectedId(id);
    setRouteDestination({ id: shelter.id, kind: 'shelter', name: shelter.name, address: shelter.address, location: shelter.location });
  }
  const areaProps = { areas, province, district, onProvince: changeProvince, onDistrict: changeDistrict, prefix: 'toolbar' };
  function changeMapMode(mode: 'nearby' | 'regions') {
    requestId.current += 1; setLocating(false); setLocationError('');
    setMapMode(mode); setDialogOpen(false); setListOpen(false); setSelectedId(null);
    closeDirections();
  }
  const moved = location && distanceMeters(location.point, center) > 200;
  const pending = (showShelters && (shelters.loading || !!shelters.error || shelters.data?.meta.status !== 'ready')) || (showWater && (facilities.loading || !!facilities.error || facilities.data?.meta.status !== 'ready'));
  const totalText = pending && nearby.total === 0 ? '데이터 확인 필요' : nearby.total > nearby.items.length ? `${nearby.total}곳 중 가까운 ${nearby.items.length}곳` : `${nearby.total}곳`;
  const failedDatasets = [showShelters && shelters.error ? '대피소' : '', showWater && facilities.error ? '급수시설' : ''].filter(Boolean);
  const datasetsLoading = (showShelters && shelters.loading) || (showWater && facilities.loading);
  function retryFailedDatasets() {
    if (showShelters && shelters.error) shelters.retry();
    if (showWater && facilities.error) facilities.retry();
  }
  const facilitySummary = !location ? '위치를 설정해 주세요'
    : !showShelters && !showWater ? '시설 선택 꺼짐'
    : `반경 ${formatDistance(radiusM)} · ${totalText}`;
  const showDrawerHandle = mapMode === 'nearby' && !picking;
  const drawerClosed = showDrawerHandle && !drawerOpen;
  function toggleResults() {
    setListOpen(drawerClosed || !listOpen);
    setDrawerOpen(true);
  }
  return <div className={`app-shell${mapMode === 'regions' ? ' is-distribution' : ''}`}>
    <header className="app-header"><a className="brand" href="/" aria-label="대피소 찾기 홈"><span className="brand-icon"><FacilityIcon kind="shelter" /></span><span>대피소<span className="brand-light">찾기</span></span></a>
      <div className="map-mode-switch" role="group" aria-label="지도 보기 방식">
        <button type="button" aria-pressed={mapMode === 'nearby'} disabled={picking} onClick={() => changeMapMode('nearby')}>내 주변</button>
        <button type="button" aria-pressed={mapMode === 'regions'} disabled={picking} onClick={() => changeMapMode('regions')}>지역별 분포</button>
      </div>
      <button ref={locationButton} className="header-location" aria-label="위치 설정" disabled={routePicking} onClick={() => setDialogOpen(true)}><UiIcon name="locate" /><span>위치 설정</span></button>
    </header>
    <main className={`map-stage${drawerClosed ? ' drawer-closed' : ''}`}>
      <MapView drawerOpen={drawerOpen} legendDock={legendDock} region={regionMap} sunlight={sunlight} routes={walking.routes} selectedRouteId={walking.selectedId} routeOrigin={routeOrigin?.point ?? null} onRouteSelect={selectRoute}
        locationControl={mapMode === 'nearby' && !routePicking &&
          <button type="button" className="map-tool-button" aria-label="현재 위치로 찾기" title="현재 위치로 찾기" disabled={locating} onClick={() => void locate()}><UiIcon name="locate" /></button>}
        originRegionName={location?.regionCenter ? location.name : undefined}
        pois={pois} originLabel={location?.source === 'gps' ? 'GPS 현재 위치' : '선택한 위치'} onLocate={() => void locate()} origin={picking ? draft : location?.point ?? null} focus={focus} shelters={picking ? [] : nearby.items}
        shelterCount={showShelters && shelters.data?.meta.status === 'ready' ? nearby.counts.shelter : null}
        waterCount={showWater && facilities.data?.meta.status === 'ready' ? nearby.counts.water : null}
        selectedId={selectedId} radiusM={radiusM} picking={picking} onPick={pickPoint} onCenter={setCenter} onSelect={selectShelter} onDirections={openDirections} onPoiDirections={openPoiDirections} />
      {mapMode === 'regions' && <DistributionPanel model={distribution} night={regionNight} />}
      {showDrawerHandle && <DrawerHandle open={drawerOpen} onChange={setDrawerOpen} />}
      {mapMode === 'nearby' && !routePicking && <div id="nearby-drawer" className="nearby-drawer" inert={drawerClosed}>
      <div className="map-toolbar">
        <div className="toolbar-filter"><AreaFields {...areaProps} onProvince={value => { changeProvince(value); setDialogOpen(true); }} onDistrict={value => { changeDistrict(value); setDialogOpen(true); }} />
          <button className="building-search" onClick={() => setDialogOpen(true)}><span><UiIcon name="search" /></span> 건물·주소 찾기</button>
          <button className="mobile-place-search" onClick={() => setDialogOpen(true)}><UiIcon name="search" />지역·건물·주소 찾기</button></div>
      </div>
      {!picking && <CategoryFilters pois={pois} onPoi={(kind, value) => setPois(current => ({ ...current, [kind]: value }))} shelters={showShelters} water={showWater}
        onDirections={() => openDirections()}
        onShelters={value => { setShowShelters(value); setSelectedId(null); setVisibleRows(10); }}
        onWater={value => { setShowWater(value); setSelectedId(null); setVisibleRows(10); }} />}
      {!picking && <aside className={`nearby-panel${listOpen ? ' is-open' : ''}`} aria-label="주변 시설 목록">
        <div className="panel-heading"><h1>대피소·급수시설</h1><button type="button" className="panel-expand" aria-expanded={listOpen} onClick={() => setListOpen(open => !open)}><span className="panel-expand-desktop">{listOpen ? '작게 보기' : '크게 보기'}</span><span className="panel-expand-mobile">지도 보기</span></button></div>
        <button className="selected-location" onClick={() => setDialogOpen(true)}><span className="location-dot" aria-hidden="true" /><span><strong>{location?.name ?? '현재 위치를 설정해 주세요'}</strong><small>{location?.address ?? '위치를 정하면 가까운 대피소만 보여드려요.'}</small></span><span aria-hidden="true">›</span></button>
        {location?.accuracy !== undefined && location.accuracy > 1000 && <p className="inline-message">기기 위치 오차가 큽니다. 지도에서 위치를 확인해 주세요.</p>}
        <div className="radius-control"><span>검색 반경</span><div>{[500, 1000, 2000, 5000].map(radius => <button key={radius} aria-pressed={radiusM === radius} onClick={() => { setRadiusM(radius); setSelectedId(null); setVisibleRows(10); }}>{radius < 1000 ? `${radius}m` : `${radius / 1000}km`}</button>)}</div></div>
        <div className="results-heading"><strong>{location ? totalText : '위치 설정 전'}</strong><span>직선거리 가까운 순</span></div>
        <div className="nearby-list">
          {showShelters && <DatasetNotice label="대피소" loading={shelters.loading} error={shelters.error} hasData={!!shelters.data} onRetry={shelters.retry} />}
          {showWater && <DatasetNotice label="비상급수시설" loading={facilities.loading} error={facilities.error} hasData={!!facilities.data} onRetry={facilities.retry} water />}

          {!location ? <div className="list-empty"><span aria-hidden="true">◎</span><strong>어디에서 찾을까요?</strong><p>현재 위치를 사용하거나<br />주변 건물을 선택해 주세요.</p><button className="button primary" onClick={() => setDialogOpen(true)}>위치 설정하기</button></div>
            : !showShelters && !showWater ? <div className="list-empty"><strong>대피소·급수시설 선택 꺼짐</strong><p>편의점·마트·주유소·병원·약국은<br />카테고리를 켜고 지도에서 확인해 주세요.</p></div>
              : pending && nearby.items.length === 0 ? null
              : nearby.items.length === 0 ? <div className="list-empty"><strong>표시할 시설이 없습니다</strong><p>데이터 상태를 확인하거나<br />검색 반경을 넓혀 주세요.</p></div>
                    : nearby.items.slice(0, visibleRows).map(s => <button className={`shelter-result${selectedId === s.id ? ' is-selected' : ''}`} key={s.id} onClick={() => selectShelter(s.id)}>
                      <span className={`shelter-rank ${s.kind}`}><FacilityIcon kind={s.kind} /></span><span className="shelter-result-text"><strong>{s.name}</strong><small>{s.address}</small><span className="result-tags"><em>직선 {formatDistance(s.distanceM)}</em><span>{s.kind === 'water' ? '비상급수시설' : '민방위 대피소'}</span></span></span><span className="result-arrow" aria-hidden="true">›</span>
                    </button>)}
          {visibleRows < nearby.items.length && <button className="more-results" onClick={() => setVisibleRows(count => count + 10)}>더 보기 ({visibleRows}/{nearby.items.length})</button>}
        </div>
        <details className="panel-data"><summary>데이터 기준·출처</summary><div className="collection-dates" aria-label="시설 데이터 수집일">
          {showShelters && shelters.data?.meta.fetched_at && <span>대피소 수집 {new Date(shelters.data.meta.fetched_at).toLocaleDateString('ko-KR')}</span>}
          {showWater && facilities.data?.meta.fetched_at && <span>급수시설 수집 {new Date(facilities.data.meta.fetched_at).toLocaleDateString('ko-KR')}</span>}
        </div>
        <div className="panel-footer"><span>수집본 기준 · 개방·음용·운영 여부는 현장 확인 필요</span>{showShelters && shelters.data?.meta.source_url && <a href={shelters.data.meta.source_url} target="_blank" rel="noreferrer">대피소 출처 ↗</a>}{showWater && facilities.data?.meta.source_url && <a href={facilities.data.meta.source_url} target="_blank" rel="noreferrer">급수시설 출처 ↗</a>}</div></details>
      </aside>}
      </div>}
      {picking ? <div className="pick-bar" role="status"><strong>{routePicking ? (draft ? '이곳을 출발지로 설정할까요?' : '지도에서 출발할 위치를 눌러 주세요') : (draft ? '이 위치로 주변 대피소를 찾을까요?' : '지도에서 현재 위치를 눌러 주세요')}</strong>{routePicking && routeDestination && <small className="pick-destination">도착 · {routeDestination.name}</small>}{locationError && <small>{locationError}</small>}<div><button className="button secondary" onClick={cancelPicking}>취소</button><button className="button primary" disabled={!draft} onClick={confirmPickedLocation}>{routePicking ? '여기서 출발' : '이 위치로 설정'}</button></div></div>
        : mapMode === 'nearby' && <MapActions sunlight={sunlight} locationLabel={location?.source === 'gps' ? 'GPS 현재 위치' : '선택한 위치'}
          summary={facilitySummary} resultCount={location && (showShelters || showWater) && !(pending && !nearby.total) ? nearby.total : null}
          onLegendDock={setLegendDock} moved={!!moved} listOpen={listOpen && !drawerClosed} routeCount={walking.routes.length}
          failed={failedDatasets} loading={datasetsLoading} onRetry={retryFailedDatasets}
          onSearchHere={() => chooseMapPoint(center, '현 지도 중심')} onToggleList={toggleResults}
          onShowRoutes={() => setRouteOpen(true)} onClearRoutes={clearRoutes} />}
    </main>
    {routeOpen && <WalkingRouteDialog origin={routeOrigin} destination={routeDestination} candidates={routeCandidates}
      routes={walking.routes} shelters={all} busy={walking.busy} error={walking.error} completed={walking.completed}
      selectedRouteId={walking.selectedId} onFind={() => findRoute()} onCompare={() => findRoute(true)} onSelectRoute={selectRoute}
      locating={routeLocating} locationError={routeLocationError} onLocate={() => void locateRouteOrigin()}
      onPickOrigin={pickRouteOrigin} onSelect={selectDestination} onClose={closeDirections} />}
    {dialogOpen && <LocationDialog {...areaProps} shelters={all} locating={locating} locationError={locationError}
      onManualInput={() => { requestId.current += 1; setLocating(false); }}
      onLocate={() => void locate()} onChoose={choosePlace} onPickMap={startPicking}
      onExploreRegions={() => changeMapMode('regions')}
      onClose={closeLocationDialog} />}
  </div>;
}

function toRouteDestination(place: NearbyPlace): RouteDestination {
  // Map IDs are "shelter:<id>" or "water:<id>"; the server expects the bare backend ID.
  return { id: place.id.slice(`${place.kind}:`.length), kind: place.kind, name: place.name, address: place.address, location: place.location };
}

function DatasetNotice({ label, loading, error, hasData, onRetry, water = false }: {
  label: string; loading: boolean; error: string | null; hasData: boolean; onRetry: () => void; water?: boolean;
}) {
  if (!loading && !error) return null;
  return <div className={`dataset-notice dataset-recovery${water ? ' water' : ''}`} role="status">
    <span><strong>{loading ? `${label} 불러오는 중…` : `${label} 조회 실패`}</strong>
      {!loading && error && <small>{error}{hasData ? ' 이전에 불러온 정보를 표시합니다.' : ''}</small>}
    </span>
    {error && <button type="button" disabled={loading} onClick={onRetry} aria-label={`${label} 다시 시도`}>다시 시도</button>}
  </div>;
}
