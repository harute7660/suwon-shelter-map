import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import * as maplibregl from 'maplibre-gl';
import type { GeoJSONSource } from 'maplibre-gl';
import type { FeatureCollection } from 'geojson';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { filterPois, type MapPoi, type PoiVisibility } from './poi';
import { loadNearbyPois } from './nearbyPois';
import { collectPoiChoices } from './poiChoices';
import { addNearbyPoiLayers, setNearbyPoiData, POI_SOURCE, POI_CLUSTERS, POI_POINTS } from './nearbyPoiLayers';
const HIDE_BASE_POIS: PoiVisibility = { fuel: false, convenience: false, supermarket: false, pharmacy: false, hospital: false };
import { distanceMeters, toLngLat } from '../shared/geo';
import type { Point, WalkingRoute } from '../shared/types';
import { addWalkingRouteLayers, fitWalkingRoutes } from './walkingRouteLayers';
import { createWalkingRouteRecovery } from './walkingRouteRecovery';
import { RouteMetricPanels } from './RouteMetricPanels';
import { routeMarkerId } from '../features/routes/routeRequest';
import { formatWalkTime } from '../features/routes/routeGeometry';
import type { NearbyPlace } from '../features/facilities/nearbyPlaces';
import { formatDistance, SEOUL } from '../features/location/location';
import type { Sunlight } from '../features/sunlight/solar';
import { createSunlightTheme } from './sunlightTheme';
import { addBuildingLayers, buildingModeActive, BUILDING_WALL, setBuildingRolesReady, setBuildingVisibility } from './buildingStyle';
import { watchBuildingShadows } from './buildingShadows';
import type { RegionMapState } from '../features/distribution/types';
import { addRegionLayers, fitRegion, REGION_HIT_LAYERS, updateRegionLayers } from './regionLayers';
import { captureNearbyCamera, nearbyCameraPadding, restoreNearbyCamera } from './nearbyCamera';
import { addWaterRegionLayers, selectedWaterShelter, updateWaterRegionLayers,
  WATER_REGION_CLUSTERS, WATER_REGION_HIT_LAYERS, WATER_REGION_PINS, WATER_REGION_SOURCE } from './waterRegionLayers';
import { mountWaterPair } from './waterPairOverlay';
import { createNearbyMapDataUpdater } from './nearbyMapData';
import { BASEMAP_STYLE, MAP_LOADING, watchMapRecovery, type MapNotice } from './mapRecovery';
import './mapNotice.css';
import './mapTools.css';
import { EmergencyTools } from '../features/preparedness/EmergencyTools';
import { OriginSummary } from './OriginSummary';
import { BuildingUseLegend } from './BuildingUseLegend';
import { watchBuildingRoles } from './buildingRoleEvidence';
import { FACILITY_DETAIL_ZOOM } from './facilityZoom';

maplibregl.setWorkerUrl(workerUrl);
export const CAMPUS: Point = { longitude: 127.0358, latitude: 37.3005 };
const MAP_BOUNDS: maplibregl.LngLatBoundsLike = [[120.8, 30.5], [132.3, 47]];
const NO_POIS: MapPoi[] = [];
export type MapFocus = { point: Point; zoom: number };
type Props = { drawerOpen: boolean; region: RegionMapState | null; sunlight: Sunlight | null; routes: WalkingRoute[]; selectedRouteId: string | null; routeOrigin: Point | null; onRouteSelect: (id: string) => void;
  shelterCount: number | null; waterCount: number | null; originRegionName?: string; locationControl: ReactNode;
  legendDock: HTMLDivElement | null;
  pois: PoiVisibility; originLabel: string; onLocate: () => void; origin: Point | null; focus: MapFocus | null; shelters: NearbyPlace[]; selectedId: string | null; radiusM: number; picking: boolean; onPick: (point: Point) => void; onCenter: (point: Point) => void; onSelect: (id: string) => void; onDirections: (shelter: NearbyPlace) => void; onPoiDirections: (poi: MapPoi) => void };

function overviewOrigin(props: Props) {
  return props.region || props.picking || props.routes.length ? null : props.origin;
}

function syncOverviewOrigin(map: maplibregl.Map, props: Props) {
  const origin = overviewOrigin(props);
  map.getSource<GeoJSONSource>('overview-origin')?.setData(origin
    ? { type: 'Point', coordinates: toLngLat(origin) }
    : { type: 'FeatureCollection', features: [] });
}

function appendWalkingDirections(content: HTMLElement, route: WalkingRoute | undefined, buttonLabel: string, onClick: () => void) {
  const metrics = document.createElement('div'); metrics.className = 'route-popup-metrics';
  for (const [label, text] of [['도보 거리', route ? formatDistance(route.distance_m) : '조회 전'], ['예상 시간', route ? formatWalkTime(route.duration_s) : '조회 전']]) {
    const metric = document.createElement('div');
    const caption = document.createElement('span'); caption.textContent = label;
    const value = document.createElement('b'); value.textContent = text;
    metric.append(caption, value); metrics.append(metric);
  }
  const directions = document.createElement('button'); directions.type = 'button';
  directions.className = 'popup-directions'; directions.textContent = buttonLabel;
  directions.setAttribute('aria-haspopup', 'dialog');
  directions.addEventListener('click', onClick);
  content.append(metrics, directions);
}

function pinImage(color: string, water = false) {
  const canvas = document.createElement('canvas'); canvas.width = 48; canvas.height = 60;
  const ctx = canvas.getContext('2d')!;
  ctx.beginPath(); ctx.moveTo(24, 57); ctx.bezierCurveTo(20, 47, 4, 36, 4, 23);
  ctx.bezierCurveTo(4, -3, 44, -3, 44, 23); ctx.bezierCurveTo(44, 36, 28, 47, 24, 57);
  ctx.fillStyle = color; ctx.fill(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = '#fff'; ctx.fillStyle = '#fff'; ctx.lineWidth = 2.5;
  ctx.beginPath();
  if (water) { ctx.moveTo(24, 10); ctx.bezierCurveTo(20, 17, 15, 22, 15, 27); ctx.bezierCurveTo(15, 39, 33, 39, 33, 27); ctx.bezierCurveTo(33, 22, 28, 17, 24, 10); ctx.fill(); }
  else { ctx.moveTo(12, 23); ctx.lineTo(24, 12); ctx.lineTo(36, 23); ctx.moveTo(16, 22); ctx.lineTo(16, 34); ctx.lineTo(32, 34); ctx.lineTo(32, 22); ctx.moveTo(24, 34); ctx.lineTo(24, 26); ctx.stroke(); }
  return ctx.getImageData(0, 0, 48, 60);
}
export function MapView(props: Props) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const applySunlight = useRef<ReturnType<typeof createSunlightTheme> | null>(null);
  const applyRegion = useRef<(() => void) | null>(null);
  const updateNearbyData = useRef<ReturnType<typeof createNearbyMapDataUpdater> | null>(null);
  const routeRecoveryRef = useRef<ReturnType<typeof createWalkingRouteRecovery> | null>(null);
  const recoveryRef = useRef<ReturnType<typeof watchMapRecovery> | null>(null);
  const [originElement] = useState(() => {
    const dot = document.createElement('div');
    dot.className = 'origin-marker';
    dot.setAttribute('role', 'group');
    return dot;
  });
  const [overview, setOverview] = useState(true);
  const popupRef = useRef<maplibregl.Popup | null>(null);
  const waterPopupRef = useRef<ReturnType<typeof mountWaterPair> | null>(null);
  const poiDataRef = useRef<MapPoi[]>([]);
  const [poiResult, setPoiResult] = useState<{ origin: Point; radius: number; items: MapPoi[] } | null>(null);
  const poiReady = poiResult !== null && poiResult.origin === props.origin && poiResult.radius === props.radiusM;
  const poiData = poiReady ? poiResult.items : NO_POIS;
  const poiCounts = useMemo(() => {
    const counts = { fuel: 0, convenience: 0, supermarket: 0, hospital: 0, pharmacy: 0 };
    for (const item of poiData) counts[item.category]++;
    return counts;
  }, [poiData]);
  const [poiStatus, setPoiStatus] = useState('');
  const [poiFailed, setPoiFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const anyPoiEnabled = Object.values(props.pois).some(Boolean);
  const regionMode = props.region !== null;
  const latest = useRef(props); latest.current = props;
  const previousDrawerOpen = useRef(props.drawerOpen);
  const [poi, setPoi] = useState<MapPoi | null>(null);
  const [poiChoices, setPoiChoices] = useState<MapPoi[]>([]);
  const [notice, setNotice] = useState<MapNotice | null>(MAP_LOADING);
  const [threeD, setThreeD] = useState(false);
  const threeDRef = useRef(threeD); threeDRef.current = threeD;
  useEffect(() => {
    const controller = new AbortController();
    setPoiResult(null); setPoi(null); setPoiChoices([]); setPoiFailed(false);
    const origin = props.origin;
    if (!origin || props.picking || props.region || !anyPoiEnabled) { setPoiStatus(''); return; }
    setPoiStatus('주변 생활·의료시설 불러오는 중…');
    loadNearbyPois(origin, props.radiusM, controller.signal)
      .then(items => { if (!controller.signal.aborted) { setPoiResult({ origin, radius: props.radiusM, items }); setPoiStatus(items.length ? '' : '조회된 생활·의료시설 정보가 없습니다. 일부 시설은 누락될 수 있습니다.'); } })
      .catch(() => { if (!controller.signal.aborted) { controller.abort(); setPoiStatus('주변 생활·의료시설을 불러오지 못했습니다.'); setPoiFailed(true); } });
    return () => controller.abort();
  }, [props.origin, props.radiusM, props.picking, !!props.region, anyPoiEnabled, retry]);
  poiDataRef.current = poiData;
  useEffect(() => {
    if (!container.current) return;
    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({ container: container.current,
        style: BASEMAP_STYLE, center: toLngLat(SEOUL), zoom: 11,
        maxBounds: MAP_BOUNDS, minZoom: 4, maxZoom: 19, renderWorldCopies: false,
        attributionControl: { compact: true },
      });
    } catch { setNotice({ kind: 'fatal', message: '지도를 시작할 수 없습니다. WebGL을 지원하는 브라우저를 사용해 주세요.' }); return; }
    mapRef.current = map;
    const stopShadowUpdates = watchBuildingShadows(map);
    const stopBuildingRoles = watchBuildingRoles(map, ready => setBuildingRolesReady(map, ready), () => buildingModeActive(map));
    updateNearbyData.current = createNearbyMapDataUpdater(map);
    const routeRecovery = createWalkingRouteRecovery(map);
    routeRecoveryRef.current = routeRecovery;
    const recovery = watchMapRecovery(map, setNotice);
    recoveryRef.current = recovery;
    let normalCamera: ReturnType<typeof captureNearbyCamera> | null = null;
    let focusBeforeRegions: MapFocus | null = null;
    let previousCollection: RegionMapState['collection'] = null;
    let previousFocus: RegionMapState['focusRegion'] = null;
    let previous3D = false;
    let previousMetric: RegionMapState['metric'] | undefined;
    let previousCategory: RegionMapState['category'] | undefined;
    applyRegion.current = () => {
      if (!map.getSource('administrative-regions')) return;
      const region = latest.current.region;
      updateRegionLayers(map, region);
      updateWaterRegionLayers(map, region);
      if (region) {
        if (!normalCamera) {
          normalCamera = captureNearbyCamera(map);
          focusBeforeRegions = latest.current.focus;
        }
        setBuildingVisibility(map, 'none');
        popupRef.current?.remove();
        if (previousCollection !== region.collection || previousFocus !== region.focusRegion || previous3D !== region.threeD
          || (region.threeD && (previousMetric !== region.metric || previousCategory !== region.category))) fitRegion(map, region);
        previousCollection = region.collection; previousFocus = region.focusRegion; previous3D = region.threeD;
        previousMetric = region.metric; previousCategory = region.category;
      } else if (normalCamera) {
        if (latest.current.focus && latest.current.focus !== focusBeforeRegions) {
          // A new search focus owns the flight. Restore the nearby viewing angle first.
          map.jumpTo({ pitch: normalCamera.pitch, bearing: normalCamera.bearing });
        } else {
          restoreNearbyCamera(map, normalCamera, latest.current.routes, latest.current.selectedRouteId);
        }
        setBuildingVisibility(map, threeDRef.current ? 'visible' : 'none');
        normalCamera = null; previousCollection = null; previousFocus = null;
      }
    };
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');
    map.on('zoom', () => setOverview(map.getZoom() < FACILITY_DETAIL_ZOOM));
    map.on('moveend', () => { const center = map.getCenter(); latest.current.onCenter({ longitude: center.lng, latitude: center.lat }); });
    map.on('resize', () => {
      const { region, routes, selectedRouteId, origin, drawerOpen } = latest.current;
      if (region) fitRegion(map, region);
      else if (routes.length) fitWalkingRoutes(map, routes, selectedRouteId);
      else if (origin) {
        const padding = nearbyCameraPadding(map.getContainer().clientWidth, drawerOpen);
        if (map.getPadding().left !== padding.left) map.jumpTo({ center: map.getCenter(), padding });
      }
    });
    map.on('style.load', () => {
      applySunlight.current = createSunlightTheme(map);
      const empty: FeatureCollection = { type: 'FeatureCollection', features: [] };
      const label = map.getStyle().layers.find(layer => layer.type === 'symbol' && layer.layout?.['text-field']);
      map.addSource('search-range', { type: 'geojson', data: empty });
      map.addLayer({ id: 'range-fill', source: 'search-range', type: 'fill', paint: { 'fill-color': '#2b72c4', 'fill-opacity': .045 } }, label?.id);
      map.addLayer({ id: 'range-casing', source: 'search-range', type: 'line',
        paint: { 'line-color': '#fff', 'line-width': 4.5 } }, label?.id);
      map.addLayer({ id: 'range-outline', source: 'search-range', type: 'line' }, label?.id);
      map.addSource('overview-origin', { type: 'geojson', data: empty });
      map.addLayer({ id: 'overview-origin-dot', source: 'overview-origin', type: 'circle', maxzoom: FACILITY_DETAIL_ZOOM,
        paint: { 'circle-radius': 5, 'circle-color': '#3285d6', 'circle-stroke-width': 2, 'circle-stroke-color': '#fff' } }, label?.id);
      syncOverviewOrigin(map, latest.current);
      addNearbyPoiLayers(map);
      map.addSource('shelters', { type: 'geojson', data: empty, cluster: true, clusterRadius: 60, clusterMaxZoom: 14, clusterProperties: { water_count: ['+', ['case', ['==', ['get', 'kind'], 'water'], 1, 0]] } });
      // Match facility controls: shelter green, water blue; selection keeps its category color.
      map.addImage('shelter-pin', pinImage('#285f53')); map.addImage('selected-pin', pinImage('#183f36')); map.addImage('water-pin', pinImage('#1768b5', true)); map.addImage('selected-water-pin', pinImage('#104a82', true));
      map.addLayer({ id: 'shelter-cluster-disc', type: 'circle', source: 'shelters', minzoom: FACILITY_DETAIL_ZOOM, filter: ['has', 'point_count'],
        paint: { 'circle-radius': 12, 'circle-color': ['case', ['==', ['get', 'water_count'], ['get', 'point_count']], '#205f91', '#315c56'],
          'circle-stroke-width': 1.5, 'circle-stroke-color': '#f3f8f6' } });
      map.addLayer({ id: 'shelter-clusters', type: 'symbol', source: 'shelters', minzoom: FACILITY_DETAIL_ZOOM, filter: ['has', 'point_count'], layout: {
        'text-field': ['to-string', ['get', 'point_count']], 'text-font': ['Noto Sans Regular'], 'text-size': 12,
        'text-allow-overlap': true, 'text-ignore-placement': true,
      }, paint: { 'text-color': '#ffffff' } });
      map.addLayer({ id: 'shelter-pins', type: 'symbol', source: 'shelters', minzoom: FACILITY_DETAIL_ZOOM, filter: ['!', ['has', 'point_count']], layout: {
        'icon-image': ['case', ['==', ['get', 'kind'], 'water'], ['case', ['get', 'selected'], 'selected-water-pin', 'water-pin'], ['case', ['get', 'selected'], 'selected-pin', 'shelter-pin']], 'icon-size': ['case', ['get', 'selected'], .82, .7], 'icon-anchor': 'bottom', 'icon-allow-overlap': true,
        'text-field': '', 'text-font': ['Noto Sans Regular'], 'text-size': 11,
        'text-offset': [0, -2.3], 'text-allow-overlap': true,
      }, paint: { 'text-color': '#fff' } });
      addBuildingLayers(map, !latest.current.region && threeDRef.current ? 'visible' : 'none');
      setNearbyPoiData(map, poiDataRef.current, latest.current.pois, latest.current.picking);
      addWalkingRouteLayers(map);
      addRegionLayers(map);
      addWaterRegionLayers(map);
      // Dedicated radius-based data owns these categories at every zoom; avoid duplicate basemap labels.
      for (const layer of map.getStyle().layers.filter(l => l.type === 'symbol' && 'source-layer' in l && l['source-layer'] === 'poi')) {
        map.setFilter(layer.id, filterPois(map.getFilter(layer.id) || undefined, HIDE_BASE_POIS));
      }
      updateNearbyData.current?.(latest.current);
      applySunlight.current(latest.current.sunlight, latest.current.region !== null, threeDRef.current);
      applyRegion.current?.();
      routeRecovery.restore(latest.current.routes, latest.current.selectedRouteId, !latest.current.region);
    });
    // Delegated listeners belong to the map and survive a style retry; register just once.
    for (const layer of [...REGION_HIT_LAYERS, ...WATER_REGION_HIT_LAYERS]) {
      map.on('mouseenter', layer, () => { if (latest.current.region) map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', layer, () => { map.getCanvas().style.cursor = ''; });
    }
    for (const layer of ['shelter-cluster-disc', 'shelter-pins', POI_CLUSTERS, POI_POINTS]) {
      map.on('mouseenter', layer, () => { if (!latest.current.picking) map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', layer, () => { map.getCanvas().style.cursor = latest.current.picking ? 'crosshair' : ''; });
    }
    const queryFeatures = (point: maplibregl.PointLike, layers: string[]) => {
      // Initial loading and retry temporarily remove custom layers from the style.
      const available = layers.filter(id => map.getLayer(id));
      return available.length ? map.queryRenderedFeatures(point, { layers: available }) : [];
    };
    map.on('click', event => {
      setPoiChoices([]);
      if (latest.current.picking) { latest.current.onPick({ longitude: event.lngLat.lng, latitude: event.lngLat.lat }); return; }
      if (latest.current.region) {
        if (!map.getLayer('region-area')) return;
        const activeRegion = latest.current.region;
        if (activeRegion.metric === 'water_access' && activeRegion.waterShelters) {
          const cluster = queryFeatures(event.point, [WATER_REGION_CLUSTERS])[0];
          if (cluster?.geometry.type === 'Point') {
            const center = cluster.geometry.coordinates as [number, number];
            const source = map.getSource(WATER_REGION_SOURCE) as GeoJSONSource;
            source.getClusterExpansionZoom(Number(cluster.properties.cluster_id))
              .then(zoom => {
                if (mapRef.current === map && map.getSource(WATER_REGION_SOURCE) === source
                  && latest.current.region?.waterShelters === activeRegion.waterShelters) map.easeTo({ center, zoom });
              }).catch(() => { if (mapRef.current === map && map.getSource(WATER_REGION_SOURCE) === source) setNotice({ kind: 'hint', message: '대피소 묶음을 확대하지 못했습니다. 지도를 직접 확대해 주세요.' }); });
            return;
          }
          const shelter = queryFeatures(event.point, [WATER_REGION_PINS])[0];
          if (shelter) { activeRegion.onSelectWaterShelter?.(String(shelter.properties.id)); return; }
        }
        const region = queryFeatures(event.point, REGION_HIT_LAYERS)[0];
        if (region) latest.current.region.onSelect(String(region.properties.code));
        return;
      }
      if (!map.getLayer('shelter-pins')) return;
      const cluster = queryFeatures(event.point, ['shelter-cluster-disc'])[0];
      if (cluster?.geometry.type === 'Point') {
        setPoi(null);
        const center = cluster.geometry.coordinates as [number, number];
        const source = map.getSource('shelters') as GeoJSONSource;
        source.getClusterExpansionZoom(Number(cluster.properties.cluster_id))
          .then(zoom => { if (mapRef.current === map && map.getSource('shelters') === source) map.easeTo({ center, zoom }); })
          .catch(() => { if (mapRef.current === map && map.getSource('shelters') === source) setNotice({ kind: 'hint', message: '묶음을 확대하지 못했습니다. 지도를 직접 확대해 주세요.' }); });
        return;
      }
      const shelter = queryFeatures(event.point, ['shelter-pins'])[0];
      if (shelter) { setPoi(null); latest.current.onSelect(String(shelter.properties.id)); return; }
      if (map.getLayer('walking-route-ends')) {
        const route = queryFeatures(event.point, ['walking-route-ends', 'walking-route-lines'])[0];
        if (route) { latest.current.onRouteSelect(String(route.properties.id)); return; }
      }
      const resourceCluster = queryFeatures(event.point, [POI_CLUSTERS])[0];
      if (resourceCluster?.geometry.type === 'Point') {
        setPoi(null);
        const center = resourceCluster.geometry.coordinates as [number, number];
        const source = map.getSource(POI_SOURCE) as GeoJSONSource;
        source.getClusterExpansionZoom(Number(resourceCluster.properties.cluster_id))
          .then(zoom => { if (mapRef.current === map && map.getSource(POI_SOURCE) === source) map.easeTo({ center, zoom }); })
          .catch(() => { if (mapRef.current === map && map.getSource(POI_SOURCE) === source) setNotice({ kind: 'hint', message: '시설 묶음을 확대하지 못했습니다. 지도를 직접 확대해 주세요.' }); });
        return;
      }
      const resources = queryFeatures(event.point, [POI_POINTS, 'resource-names']);
      const choices = collectPoiChoices(resources, poiDataRef.current, latest.current.pois);
      setPoi(choices.length === 1 ? choices[0] : null);
      if (choices.length > 1) setPoiChoices(choices);
    });
    return () => {
      recovery.dispose(); recoveryRef.current = null; updateNearbyData.current = null;
      routeRecoveryRef.current = null;
      applySunlight.current = null; applyRegion.current = null;
      popupRef.current?.remove(); waterPopupRef.current?.remove();
      stopShadowUpdates();
      stopBuildingRoles();
      map.remove(); mapRef.current = null;
    };
  }, []);
  useEffect(() => { applySunlight.current?.(props.sunlight, regionMode, threeD); }, [props.sunlight, regionMode, threeD]);
  useEffect(() => { applyRegion.current?.(); }, [props.region]);
  useEffect(() => {
    const map = mapRef.current;
    if (map) setNearbyPoiData(map, poiData, props.pois, props.picking);
    setPoi(current => current && !props.pois[current.category] ? null : current);
  }, [poiData, props.pois, props.picking]);
  useEffect(() => {
    setPoiChoices(current => current.length ? [] : current);
  }, [poiData, props.pois, props.picking, props.selectedId, props.origin, props.radiusM]);
  useEffect(() => { updateNearbyData.current?.(props); }, [props.shelters, props.selectedId, props.origin, props.radiusM, props.picking]);
  useEffect(() => {
    if (mapRef.current) syncOverviewOrigin(mapRef.current, props);
  }, [props.origin, regionMode, props.picking, props.routes.length]);
  useEffect(() => {
    routeRecoveryRef.current?.update(props.routes, props.selectedRouteId, !props.region);
  }, [props.routes, props.selectedRouteId]);
  useEffect(() => {
    const map = mapRef.current; if (!map) return;
    const origin = props.routes.length ? props.routeOrigin : props.origin;
    if (origin && !props.region && !(overview && overviewOrigin(props))) {
      originElement.setAttribute('aria-label', props.routes.length ? '길찾기 출발지' : props.originLabel);
      const marker = new maplibregl.Marker({ element: originElement }).setLngLat(toLngLat(origin)).addTo(map);
      return () => { marker.remove(); };
    }
  }, [originElement, props.origin, props.routeOrigin, props.originLabel, props.routes.length, props.picking, regionMode, overview]);
  useEffect(() => {
    if (!props.focus || props.region) return;
    mapRef.current?.flyTo({ center: toLngLat(props.focus.point), zoom: props.focus.zoom, duration: 650,
      padding: nearbyCameraPadding(window.innerWidth, props.drawerOpen) });
  }, [props.focus]);
  useEffect(() => {
    if (previousDrawerOpen.current === props.drawerOpen) return;
    previousDrawerOpen.current = props.drawerOpen;
    const map = mapRef.current;
    if (!map || props.region || window.innerWidth < 960) return;
    if (props.routes.length) fitWalkingRoutes(map, props.routes, props.selectedRouteId);
    else map.easeTo({ center: map.getCenter(), padding: nearbyCameraPadding(map.getContainer().clientWidth, props.drawerOpen), duration: 180 });
  }, [props.drawerOpen]);
  useEffect(() => { if (mapRef.current) mapRef.current.getCanvas().style.cursor = props.picking ? 'crosshair' : ''; }, [props.picking]);
  useEffect(() => {
    waterPopupRef.current?.remove(); waterPopupRef.current = null;
    const map = mapRef.current, shelter = selectedWaterShelter(props.region);
    if (!map || !shelter || props.picking) return;
    const pair = mountWaterPair(map, shelter, () => latest.current.region?.onClearWaterShelter?.());
    waterPopupRef.current = pair;
    return () => { pair.remove(); if (waterPopupRef.current === pair) waterPopupRef.current = null; };
  }, [props.region?.metric, props.region?.waterShelters, props.region?.selectedWaterShelterId, props.picking]);
  useEffect(() => {
    if (poi || poiChoices.length) return;
    popupRef.current?.remove();
    const map = mapRef.current, shelter = props.shelters.find(s => s.id === props.selectedId);
    if (!map || !shelter || poi || props.picking || props.region) return;
    const content = document.createElement('div'); content.className = 'shelter-popup';
    const title = document.createElement('strong'); title.textContent = `${shelter.kind === 'water' ? '비상급수시설' : '민방위 대피소'} · ${shelter.name}`;
    const address = document.createElement('p'); address.textContent = shelter.address;
    const note = document.createElement('small'); note.textContent = `직선 ${formatDistance(shelter.distanceM)} · 등록시설 정보이며 현재 개방 여부는 확인이 필요합니다.`;
    if (shelter.kind === 'water') note.textContent = `직선 ${formatDistance(shelter.distanceM)} · ${shelter.waterUsage === 'drinking' ? '등록 용도: 음용수' : shelter.waterUsage === 'domestic' ? '등록 용도: 생활용수' : '음용 여부 미확인'} · 현재 수질과 운영 여부는 현장 확인이 필요합니다.`;
    content.append(title, address, note);
    appendWalkingDirections(content, props.routes.find(route => routeMarkerId(route) === shelter.id),
      shelter.kind === 'water' ? '이 급수시설로 길찾기 ↗' : '이 대피소로 길찾기 ↗',
      () => latest.current.onDirections(shelter));
    popupRef.current = new maplibregl.Popup({ maxWidth: '290px', offset: 32 }).setLngLat(toLngLat(shelter.location)).setDOMContent(content).addTo(map);
  }, [props.selectedId, props.shelters, props.routes, poi, poiChoices, props.picking]);
  useEffect(() => { if (props.picking) setPoi(null); }, [props.picking]);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !poiChoices.length || props.picking || props.region) return;
    popupRef.current?.remove();
    const content = document.createElement('div'); content.className = 'shelter-popup poi-popup';
    const title = document.createElement('strong'); title.textContent = `이 위치의 시설 ${poiChoices.length}곳`;
    const hint = document.createElement('small'); hint.textContent = '확인할 시설을 선택해 주세요.';
    const list = document.createElement('div'); list.className = 'poi-choice-list';
    for (const choice of poiChoices) {
      const button = document.createElement('button'); button.type = 'button';
      const name = document.createElement('strong'); name.textContent = choice.name;
      const address = document.createElement('span'); address.textContent = `${choice.kind} · ${choice.address ?? ''}`;
      button.append(name, address);
      button.addEventListener('click', event => {
        event.stopPropagation(); setPoiChoices([]); setPoi(choice);
      });
      list.append(button);
    }
    content.append(title, hint, list);
    const popup = new maplibregl.Popup({ maxWidth: '310px', offset: 12 })
      .setLngLat(toLngLat(poiChoices[0].location)).setDOMContent(content).addTo(map);
    popupRef.current = popup;
    return () => { popup.remove(); };
  }, [poiChoices, props.picking]);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !poi || props.picking || props.region) return;
    popupRef.current?.remove();
    const content = document.createElement('div'); content.className = 'shelter-popup poi-popup';
    const category = document.createElement('span'); category.className = 'poi-kind';
    category.textContent = poi.subcategory ? `${poi.kind} · ${poi.subcategory}` : poi.kind;
    const title = document.createElement('strong'); title.textContent = poi.name;
    const distance = document.createElement('p');
    distance.textContent = props.origin ? `${props.originLabel} 기준 직선 ${formatDistance(distanceMeters(props.origin, poi.location))}` : '현재 위치를 설정하면 직선거리를 볼 수 있어요.';
    const address = document.createElement('p'); address.className = 'poi-address'; address.textContent = poi.address ?? '';
    const note = document.createElement('small'); note.textContent = `${poi.dataDate ?? ''} 기준 상가정보 · 직선거리는 도보 거리와 다릅니다.`;
    content.append(category, title, address, distance, note);
    if (poi.positionNote) {
      const position = document.createElement('small'); position.className = 'poi-position-note';
      position.textContent = poi.positionNote; content.append(position);
    }
    if (poi.sourceUrl?.startsWith('https://www.data.go.kr/')) {
      const source = document.createElement('a'); source.className = 'poi-source'; source.href = poi.sourceUrl;
      source.target = '_blank'; source.rel = 'noreferrer'; source.textContent = '소상공인시장진흥공단 · 출처 ↗'; content.append(source);
    }
    const locate = document.createElement('button'); locate.className = 'poi-locate'; locate.type = 'button'; locate.textContent = 'GPS 현재 위치로 거리 확인';
    locate.addEventListener('click', () => latest.current.onLocate()); content.append(locate);
    // Only server catalog hospitals/pharmacies have an ID the route API can look up; tile POIs do not.
    if (poi.id && (poi.category === 'hospital' || poi.category === 'pharmacy')) {
      const markerId = `${poi.category}:${poi.id}`;
      appendWalkingDirections(content, props.routes.find(route => routeMarkerId(route) === markerId),
        poi.category === 'pharmacy' ? '이 약국으로 길찾기 ↗' : '이 병원으로 길찾기 ↗',
        () => latest.current.onPoiDirections(poi));
    }
    const popup = new maplibregl.Popup({ maxWidth: '290px', offset: 12 }).setLngLat(toLngLat(poi.location)).setDOMContent(content).addTo(map);
    popupRef.current = popup;
    return () => { popup.remove(); };
  }, [poi, props.origin, props.originLabel, props.picking, props.routes]);
  function toggle3D() {
    if (props.region) { props.region.onToggle3D(); return; }
    const map = mapRef.current; if (!map?.getLayer(BUILDING_WALL)) return;
    const next = !threeD; setBuildingVisibility(map, next ? 'visible' : 'none');
    map.easeTo({ pitch: next ? 45 : 0, bearing: 0, duration: 500 }); setThreeD(next);
  }
  return <div className="map-wrap">
    {overviewOrigin(props) && !overview && props.originRegionName && createPortal(
      <span className="origin-region-label" data-night={props.sunlight?.isDay === false}>{props.originRegionName}</span>, originElement)}
    <div ref={container} className="map-canvas" aria-label={props.region ? '구·동별 시설 분포 지도' : '내 주변 대피소와 비상급수시설 지도'} />
    {threeD && !props.region && !props.picking && <BuildingUseLegend night={props.sunlight?.isDay === false} dockHost={props.legendDock} />}
    {mapRef.current && !props.region && !props.picking && props.routes.length > 0 &&
      <RouteMetricPanels map={mapRef.current} routes={props.routes} selectedId={props.selectedRouteId}
        night={props.sunlight?.isDay === false} onSelect={props.onRouteSelect} />}
    {overviewOrigin(props) && overview && <OriginSummary shelter={props.shelterCount} water={props.waterCount}
        regionName={props.originRegionName}
        counts={poiReady ? poiCounts : null} visible={props.pois} radius={formatDistance(props.radiusM)}
        night={props.sunlight?.isDay === false} onExpand={() => {
          if (!props.origin) return;
          const facility = props.shelters[0];
          const poi = poiData.find(item => props.pois[item.category]);
          const closest = poi && (!facility || distanceMeters(props.origin, poi.location) < facility.distanceM)
            ? poi.location : facility?.location;
          mapRef.current?.easeTo({ center: toLngLat(closest ?? props.origin), zoom: FACILITY_DETAIL_ZOOM + 1,
            padding: nearbyCameraPadding(window.innerWidth, props.drawerOpen) });
        }} />}
    <div className="map-tool-rail" role="group" aria-label="지도 도구">
      {props.locationControl}
      <button className="map-tool-button" type="button" onClick={toggle3D} aria-label="입체 지도 전환" disabled={props.region?.waterDetail}
        title={props.region?.waterDetail ? '대피소 위치를 확인하는 동안 평면 지도를 표시합니다.' : undefined}
        aria-pressed={props.region?.threeD ?? threeD}>{(props.region?.threeD ?? threeD) ? '2D' : '3D'}</button>
      <EmergencyTools />
    </div>
    {!props.region && !poi && !poiChoices.length && !props.picking && Object.values(props.pois).some(Boolean) && poiStatus && <div className="poi-hint" role="status">{poiStatus}{poiFailed && <button type="button" onClick={() => setRetry(value => value + 1)}>다시 시도</button>}</div>}
    {notice && <div className="map-notice" role="status">
      <span>{notice.message}</span>
      {(notice.kind === 'error' || notice.kind === 'hint') && <span className="map-notice-actions">
        {notice.kind === 'error' && <button type="button" onClick={() => {
          applySunlight.current = null;
          recoveryRef.current?.retry();
        }}>다시 시도</button>}
        <button type="button" aria-label="지도 알림 닫기" onClick={() => recoveryRef.current?.dismiss()}>닫기</button>
      </span>}
    </div>}
  </div>;
}
