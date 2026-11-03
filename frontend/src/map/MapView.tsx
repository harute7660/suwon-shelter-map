import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import type { GeoJSONSource } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import type { FeatureCollection } from 'geojson';
import { toLngLat } from '../shared/geo';
import type { Facility, Incident, Point, Shelter, WalkingRoute } from '../shared/types';
import { shelterFeatures } from './shelterFeatures';
import { RegionOverview } from './RegionOverview';
import { REGION_DETAIL_ZOOM } from './shelterRegions';

export const CAMPUS: Point = { longitude: 127.0358, latitude: 37.3005 };
maplibregl.setWorkerUrl(workerUrl);
const COLORS = ['#0b786b', '#4168c3', '#9b4a9c'];
const COUNTRY_BOUNDS: maplibregl.LngLatBoundsLike = [[124.5, 33], [131.9, 38.7]];
// Keep Shanghai near the southwest edge and leave a small margin east of Dokdo.
const MAP_BOUNDS: maplibregl.LngLatBoundsLike = [[120.8, 30.5], [132.3, 47]];
type Props = {
  origin: Point; focusPoint: Point | null; onOriginChange: (point: Point) => void;
  shelters: Shelter[]; routes: WalkingRoute[]; incidents: Incident[]; facilities: Facility[];
  candidateIds: string[];
};

function drawData(map: maplibregl.Map, props: Props) {
  const points: FeatureCollection = {
    type: 'FeatureCollection',
    features: [
      ...props.incidents.map(i => ({ ...i, name: i.title, color: '#d48125' })),
      ...props.facilities.map(f => ({ ...f, color: f.kind === 'water' ? '#2489b0' : '#bf5367' })),
    ].map(item => ({ type: 'Feature', geometry: { type: 'Point', coordinates: toLngLat(item.location) }, properties: { name: item.name, color: item.color } })),
  };
  const paths: FeatureCollection = {
    type: 'FeatureCollection',
    features: props.routes.map((route, i) => ({
      type: 'Feature', geometry: { type: 'LineString', coordinates: route.path.map(toLngLat) },
      properties: { color: COLORS[i % COLORS.length] },
    })),
  };
  (map.getSource('facilities') as GeoJSONSource | undefined)?.setData(points);
  (map.getSource('routes') as GeoJSONSource | undefined)?.setData(paths);
  (map.getSource('shelters') as GeoJSONSource | undefined)?.setData(shelterFeatures(props.shelters, props.candidateIds));
}

export function MapView(props: Props) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const popupRef = useRef<maplibregl.Popup | null>(null);
  const latest = useRef(props);
  latest.current = props;
  const [mapState, setMapState] = useState('지도를 불러오는 중…');
  const [threeD, setThreeD] = useState(false);
  const [mapInstance, setMapInstance] = useState<maplibregl.Map | null>(null);
  const [overview, setOverview] = useState(true);

  useEffect(() => {
    if (!container.current) return;
    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: container.current,
        style: 'https://tiles.openfreemap.org/styles/positron',
        bounds: COUNTRY_BOUNDS, fitBoundsOptions: { padding: 30 },
        maxBounds: MAP_BOUNDS, minZoom: 4, maxZoom: 19, renderWorldCopies: false,
        attributionControl: { compact: true },
      });
    } catch {
      setMapState('지도를 시작할 수 없습니다. WebGL을 지원하는 브라우저를 사용해 주세요.');
      return;
    }
    mapRef.current = map;
    setMapInstance(map);
    const updateOverview = () => setOverview(map.getZoom() < REGION_DETAIL_ZOOM);
    updateOverview();
    map.on('zoom', updateOverview);
    map.addControl(new maplibregl.NavigationControl(), 'top-right');
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');
    const element = document.createElement('div');
    element.className = 'origin-marker';
    element.setAttribute('aria-label', '선택한 출발 위치');
    markerRef.current = new maplibregl.Marker({ element }).setLngLat(toLngLat(latest.current.origin)).addTo(map);
    const timeout = window.setTimeout(() => setMapState('지도가 늦게 응답하고 있어요. 인터넷 연결을 확인해 주세요.'), 20000);
    map.on('load', () => {
      window.clearTimeout(timeout);
      setMapState('');
      map.addSource('routes', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addSource('facilities', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addSource('shelters', {
        type: 'geojson', data: shelterFeatures(latest.current.shelters, latest.current.candidateIds),
        cluster: true, clusterRadius: 45, clusterMaxZoom: 14,
      });
      const label = map.getStyle().layers.find(layer => layer.type === 'symbol' && layer.layout?.['text-field']);
      if (map.getSource('openmaptiles')) map.addLayer({
        id: 'buildings-3d', type: 'fill-extrusion', source: 'openmaptiles', 'source-layer': 'building',
        minzoom: 14, layout: { visibility: 'none' },
        filter: ['!=', ['get', 'hide_3d'], true],
        paint: {
          'fill-extrusion-color': '#b0c8be',
          'fill-extrusion-height': ['max', 0, ['to-number', ['get', 'render_height'], 0]],
          'fill-extrusion-base': ['max', 0, ['to-number', ['get', 'render_min_height'], 0]],
          'fill-extrusion-opacity': 0.85,
        },
      }, label?.id);
      map.addLayer({ id: 'walking-paths', type: 'line', source: 'routes', paint: { 'line-color': ['get', 'color'], 'line-width': 5, 'line-opacity': 0.85 } });
      map.addLayer({
        id: 'shelter-clusters', type: 'circle', source: 'shelters', minzoom: REGION_DETAIL_ZOOM, filter: ['has', 'point_count'],
        paint: { 'circle-color': '#1d5c46', 'circle-radius': ['step', ['get', 'point_count'], 20, 100, 25, 1000, 31], 'circle-stroke-width': 2, 'circle-stroke-color': '#fff' },
      });
      map.addLayer({
        id: 'shelter-counts', type: 'symbol', source: 'shelters', minzoom: REGION_DETAIL_ZOOM, filter: ['has', 'point_count'],
        layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-size': 12, 'text-font': ['Noto Sans Regular'] },
        paint: { 'text-color': '#fff' },
      });
      map.addLayer({
        id: 'shelter-points', type: 'circle', source: 'shelters', minzoom: REGION_DETAIL_ZOOM, filter: ['!', ['has', 'point_count']],
        paint: { 'circle-radius': ['case', ['get', 'candidate'], 9, 7], 'circle-color': ['get', 'color'], 'circle-stroke-width': 2, 'circle-stroke-color': '#fff' },
      });
      map.addLayer({ id: 'facility-points', type: 'circle', source: 'facilities', paint: { 'circle-radius': 7, 'circle-color': ['get', 'color'], 'circle-stroke-width': 2, 'circle-stroke-color': '#fff' } });
      for (const layer of ['shelter-clusters', 'shelter-points']) {
        map.on('mouseenter', layer, () => { map.getCanvas().style.cursor = 'pointer'; });
        map.on('mouseleave', layer, () => { map.getCanvas().style.cursor = ''; });
      }
      drawData(map, latest.current);
    });
    map.on('click', event => {
      if (map.getLayer('shelter-clusters')) {
        const cluster = map.queryRenderedFeatures(event.point, { layers: ['shelter-clusters'] })[0];
        if (cluster && cluster.geometry.type === 'Point') {
          const center = cluster.geometry.coordinates as [number, number];
          (map.getSource('shelters') as GeoJSONSource).getClusterExpansionZoom(Number(cluster.properties.cluster_id)).then(zoom => {
            if (mapRef.current === map) map.easeTo({ center, zoom });
          }).catch(() => setMapState('대피소 묶음을 확대하지 못했습니다. 지도를 직접 확대해 주세요.'));
          return;
        }
        const shelter = map.queryRenderedFeatures(event.point, { layers: ['shelter-points'] })[0];
        if (shelter && shelter.geometry.type === 'Point') {
          const content = document.createElement('div');
          content.className = 'shelter-popup';
          const title = document.createElement('strong');
          title.textContent = String(shelter.properties.name ?? '대피소');
          const address = document.createElement('p');
          address.textContent = String(shelter.properties.address ?? '주소 미제공');
          const note = document.createElement('small');
          note.textContent = '등록된 대피시설 정보이며 현재 개방 여부는 확인이 필요합니다.';
          content.append(title, address, note);
          popupRef.current?.remove();
          popupRef.current = new maplibregl.Popup({ maxWidth: '290px' })
            .setLngLat(shelter.geometry.coordinates as [number, number]).setDOMContent(content).addTo(map);
          return;
        }
      }
      if (map.getLayer('facility-points')) {
        const feature = map.queryRenderedFeatures(event.point, { layers: ['facility-points'] })[0];
        if (feature) {
          new maplibregl.Popup().setLngLat(event.lngLat).setText(String(feature.properties?.name ?? '시설')).addTo(map);
          return;
        }
      }
      latest.current.onOriginChange({ longitude: event.lngLat.lng, latitude: event.lngLat.lat });
    });
    map.on('error', () => setMapState('일부 지도 데이터를 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.'));
    return () => {
      window.clearTimeout(timeout);
      markerRef.current?.remove();
      popupRef.current?.remove();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => { markerRef.current?.setLngLat(toLngLat(props.origin)); }, [props.origin]);
  useEffect(() => { if (mapRef.current) drawData(mapRef.current, props); }, [props.shelters, props.candidateIds, props.routes, props.incidents, props.facilities]);
  useEffect(() => {
    if (props.focusPoint) mapRef.current?.flyTo({ center: toLngLat(props.focusPoint), zoom: 15, duration: 700 });
  }, [props.focusPoint]);

  function toggle3D() {
    const next = !threeD;
    const map = mapRef.current;
    if (!map?.getLayer('buildings-3d')) return;
    map.setLayoutProperty('buildings-3d', 'visibility', next ? 'visible' : 'none');
    map.easeTo({ pitch: next ? 50 : 0, bearing: next ? -15 : 0, duration: 600 });
    setThreeD(next);
  }

  return <div className="map-wrap">
    <div ref={container} className="map-canvas" aria-label="전국 대피소 지도. 대피소를 누르면 이름과 주소를 확인합니다." />
    {overview && mapInstance && props.shelters.length > 0 && <RegionOverview map={mapInstance} shelters={props.shelters} />}
    <div className="map-label"><span className="live-dot" /> {overview ? '시·도별 대피소' : '전국 대피소'} <span>{props.shelters.length.toLocaleString('ko-KR')}곳 표시</span></div>
    <button className="dimension-button" onClick={toggle3D} aria-pressed={threeD}>{threeD ? '2D 보기' : '3D 보기'}</button>
    {mapState && <div className="map-notice" role="status">{mapState}</div>}
    <div className="map-help">{overview ? '시·도 이름을 누르면 해당 지역을 확대합니다' : '대피소를 누르면 이름·주소, 빈 곳을 누르면 출발 위치 선택'}{threeD && <small>건물 높이는 지도 표현값이며 실제 높이와 다를 수 있습니다.</small>}</div>
  </div>;
}
