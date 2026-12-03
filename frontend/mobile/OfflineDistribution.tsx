import { useEffect, useMemo, useRef, useState } from 'react';
import { Map as LibreMap, type GeoJSONSource } from 'maplibre-gl';
import type { FeatureCollection } from 'geojson';
import { useDistribution } from '../src/features/distribution/useDistribution';
import { DistributionPanel } from '../src/features/distribution/DistributionPanel';
import { regionRenderData } from '../src/map/regionLayers';
import type { RegionCategory, RegionFeature } from '../src/features/distribution/types';
import type { Coordinates } from './offline';
import 'maplibre-gl/dist/maplibre-gl.css';
import './distribution.css';

const empty: FeatureCollection = { type: 'FeatureCollection', features: [] };

export default function OfflineDistribution({ center, night, onClose, onExplore }: {
  center: Coordinates; night: boolean; onClose: () => void;
  onExplore: (region: RegionFeature, category: RegionCategory) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<LibreMap | null>(null);
  const [noGraphics, setNoGraphics] = useState(false);
  const origin = useMemo(() => ({ longitude: center[0], latitude: center[1] }), [center]);
  const model = useDistribution(true, origin, onExplore);
  const latest = useRef(model);
  latest.current = model;
  const { collection, category, metric, selectedWaterShelterId, selected, waterShelters, threeD } = model;
  const rendered = useMemo(() => regionRenderData({ collection, category, metric, night, threeD,
    selectedCode: null, onSelect: model.onSelect, onToggle3D: () => {} }).areas,
    [collection, category, metric, night]); // Heights are included for both views.
  const water = waterShelters?.features.find(f => f.properties.id === selectedWaterShelterId);
  useEffect(() => {
    const element = dialog.current;
    const opener = document.activeElement as HTMLElement | null;
    element?.showModal();
    return () => { element?.close(); opener?.focus(); };
  }, []);
  useEffect(() => {
    if (!canvas.current) return;
    let view: LibreMap;
    try {
      view = new LibreMap({ container: canvas.current, center: [127.7, 36.25], zoom: 5,
        maxZoom: 18, attributionControl: false, renderWorldCopies: false,
        style: { version: 8, sources: {
          land: { type: 'geojson', data: '/data/basemap/land.geojson' },
          areas: { type: 'geojson', data: empty }, water: { type: 'geojson', data: empty },
          pair: { type: 'geojson', data: empty },
        }, layers: [
          { id: 'sea', type: 'background', paint: { 'background-color': '#dce9ee' } },
          { id: 'land', type: 'fill', source: 'land', paint: { 'fill-color': '#f1efe5' } },
          { id: 'region', type: 'fill', source: 'areas', paint: { 'fill-color': ['get','color'], 'fill-opacity': .64 } },
          { id: 'edge', type: 'line', source: 'areas', paint: { 'line-color': '#506374', 'line-width': 1 } },
          { id: 'column', type: 'fill-extrusion', source: 'areas', layout: { visibility: 'none' },
            paint: { 'fill-extrusion-color': ['get','color'], 'fill-extrusion-height': ['get','height'], 'fill-extrusion-opacity': .83 } },
          { id: 'shelters', type: 'circle', source: 'water', paint: { 'circle-radius': 5, 'circle-color': '#21644f', 'circle-stroke-color': 'white', 'circle-stroke-width': 1.2 } },
          { id: 'straight', type: 'line', source: 'pair', filter: ['==', '$type', 'LineString'],
            paint: { 'line-color': '#2073a9', 'line-width': 3, 'line-dasharray': [2, 1] } },
          { id: 'endpoints', type: 'circle', source: 'pair', filter: ['==', '$type', 'Point'],
            paint: { 'circle-radius': 7, 'circle-color': ['get','color'], 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } },
        ] } });
    } catch { setNoGraphics(true); return; }
    view.on('load', () => { view.resize(); setMap(view); });
    view.on('click', e => {
      const hit = view.queryRenderedFeatures(e.point, { layers: ['shelters', 'column', 'region'] })[0];
      if (hit?.layer.id === 'shelters') latest.current.onSelectWaterShelter(String(hit.properties.id));
      else if (hit?.properties.code) latest.current.onSelect(String(hit.properties.code));
    });
    const resize = new ResizeObserver(() => view.resize());
    resize.observe(canvas.current);
    return () => { resize.disconnect(); view.remove(); };
  }, []);
  useEffect(() => {
    if (!map) return;
    (map.getSource('areas') as GeoJSONSource).setData(rendered);
    map.setLayoutProperty('column', 'visibility', threeD ? 'visible' : 'none');
    map.setPaintProperty('sea','background-color', night ? '#172634' : '#dce9ee');
    map.setPaintProperty('land','fill-color', night ? '#374743' : '#f1efe5');
  }, [map, rendered, threeD, night]);
  useEffect(() => {
    if (!map) return;
    (map.getSource('water') as GeoJSONSource).setData(waterShelters ?? empty);
    const asset = water?.properties.nearest_water_coordinates;
    const start = water?.geometry.coordinates;
    const pair: FeatureCollection = asset && start ? { type: 'FeatureCollection', features: [
      { type: 'Feature', geometry: { type: 'LineString', coordinates: [start, asset] }, properties: {} },
      { type: 'Feature', geometry: { type: 'Point', coordinates: start }, properties: { color: '#21644f' } },
      { type: 'Feature', geometry: { type: 'Point', coordinates: asset }, properties: { color: '#2073a9' } },
    ] } : empty;
    (map.getSource('pair') as GeoJSONSource).setData(pair);
  }, [map, waterShelters, water]);
  useEffect(() => {
    if (!map) return;
    const box = selected?.bbox ?? collection.bbox;
    const a = water?.geometry.coordinates, b = water?.properties.nearest_water_coordinates;
    const fit = a && b ? [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])] : box;
    if (fit?.length === 4) map.fitBounds([fit[0], fit[1], fit[2], fit[3]],
      { padding: 30, duration: 0, pitch: threeD ? 50 : 0, maxZoom: a ? 16 : 13 });
  }, [map, selected, collection, water, threeD]);
  return <dialog className="pocket-distribution" ref={dialog} aria-label="지역별 분포"
    onCancel={e => { e.preventDefault(); onClose(); }}>
    <header><button onClick={onClose}>‹ 내 주변</button></header>
    <div ref={canvas} className="dist-map" aria-label="지역별 분포 지도" hidden={noGraphics}/>
    {noGraphics && <p role="status">이 기기에서는 지역별 목록으로 볼 수 있어요.</p>}
    {water && <p className="pair-caption">{water.properties.name} ↔ {water.properties.nearest_water_name} · 직선 {Math.round(water.properties.water_distance_m)}m</p>}
    <DistributionPanel model={model} night={night}/>
  </dialog>;
}
