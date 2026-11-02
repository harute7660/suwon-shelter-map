import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import type { GeoJSONSource } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import type { FeatureCollection } from 'geojson';
import { toLngLat } from '../shared/geo';
import type { Facility, Incident, Point, Shelter, WalkingRoute } from '../shared/types';

export const CAMPUS: Point = { longitude: 127.0358, latitude: 37.3005 };
maplibregl.setWorkerUrl(workerUrl);
const COLORS = ['#0b786b', '#4168c3', '#9b4a9c'];
type Props = {
  origin: Point; focusPoint: Point | null; onOriginChange: (point: Point) => void;
  shelters: Shelter[]; routes: WalkingRoute[]; incidents: Incident[]; facilities: Facility[];
};

function drawData(map: maplibregl.Map, props: Props) {
  const points: FeatureCollection = {
    type: 'FeatureCollection',
    features: [
      ...props.shelters.map((s, i) => ({ ...s, color: COLORS[i % COLORS.length] })),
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
}

export function MapView(props: Props) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const latest = useRef(props);
  latest.current = props;
  const [mapState, setMapState] = useState('수원 지도를 불러오는 중…');
  const [threeD, setThreeD] = useState(false);

  useEffect(() => {
    if (!container.current) return;
    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: container.current,
        style: 'https://tiles.openfreemap.org/styles/positron',
        center: toLngLat(latest.current.origin), zoom: 14.5, maxZoom: 19,
        attributionControl: { compact: true },
      });
    } catch {
      setMapState('지도를 시작할 수 없습니다. WebGL을 지원하는 브라우저를 사용해 주세요.');
      return;
    }
    mapRef.current = map;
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
      map.addLayer({ id: 'facility-points', type: 'circle', source: 'facilities', paint: { 'circle-radius': 7, 'circle-color': ['get', 'color'], 'circle-stroke-width': 2, 'circle-stroke-color': '#fff' } });
      drawData(map, latest.current);
    });
    map.on('click', event => {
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
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => { markerRef.current?.setLngLat(toLngLat(props.origin)); }, [props.origin]);
  useEffect(() => { if (mapRef.current) drawData(mapRef.current, props); }, [props.shelters, props.routes, props.incidents, props.facilities]);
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
    <div ref={container} className="map-canvas" aria-label="수원 지도. 지도를 클릭하면 출발 위치를 선택합니다." />
    <div className="map-label"><span className="live-dot" /> SUWON <span>수원시</span></div>
    <button className="dimension-button" onClick={toggle3D} aria-pressed={threeD}>{threeD ? '2D 보기' : '3D 보기'}</button>
    {mapState && <div className="map-notice" role="status">{mapState}</div>}
    <div className="map-help">지도를 눌러 출발 위치를 선택하세요{threeD && <small>건물 높이는 지도 표현값이며 실제 높이와 다를 수 있습니다.</small>}</div>
  </div>;
}
