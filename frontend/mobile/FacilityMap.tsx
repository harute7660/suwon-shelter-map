import { lazy, memo, Suspense, useMemo, useState } from 'react';
import { KINDS, mapHeight, mapWidth, overlaps, viewport } from './offline';
import type { Coordinates, Nearby, Shape, StreetData } from './offline';
import { indexRoads, visibleRoads } from './visibleRoads';
import { waterViewport, WaterConnection } from './WaterConnection';
import { mapPinLimit, type getMapPins } from './mapPins';

export type FacilityMapProps = {
  center: Coordinates; radius: number; shapes: Shape[]; streets: StreetData | null;
  mapPins: ReturnType<typeof getMapPins>; linkedWater: Nearby | null; selected: string | null; picking: boolean;
  night?: boolean; onSelect: (id: string) => void; onPick: (p: Coordinates) => void;
};
const DetailedMap = lazy(() => import('./DetailedMap'));

export function FacilityMap(props: FacilityMapProps) {
  const [failed, setFailed] = useState(false);
  const basic = <BasicFacilityMap {...props}/>;
  if (failed) return <>{basic}<div className="offline-map-retry" role="status">
    기본 지도 표시 중 <button type="button" onClick={() => setFailed(false)}>상세 지도 다시 열기</button>
  </div></>;
  return <Suspense fallback={basic}><DetailedMap {...props} onUnavailable={() => setFailed(true)}/></Suspense>;
}

function BasicFacilityMap({ center, radius, shapes, streets, mapPins, linkedWater, selected, picking, onSelect, onPick }: FacilityMapProps) {
  const { pins: shortlist, selectedIndex } = mapPins;
  const shelter = linkedWater ? shortlist.find(pin => pin.row[0] === selected && pin.row[2] === 'shelter')?.row : undefined;
  const baseView = useMemo(() => viewport(center, radius), [center, radius]);
  const view = useMemo(() => waterViewport(baseView, shelter, linkedWater?.row), [baseView, shelter, linkedWater]);
  return <svg className={'pocket-map' + (picking ? ' is-picking' : '')} viewBox={'0 0 ' + mapWidth + ' ' + mapHeight}
    role="group" aria-label="오프라인 시설 지도" onClick={event => {
      if (!picking) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      onPick(view.position((event.clientX - bounds.left) / bounds.width * mapWidth, (event.clientY - bounds.top) / bounds.height * mapHeight));
    }}>
    <MapBase view={view} shapes={shapes} streets={streets} />
    <circle cx={mapWidth / 2} cy={mapHeight / 2} r={radius / view.metersPerPixel} stroke="#477d70" fill="none" strokeDasharray="4 6" strokeWidth=".9" />
    {shortlist.map((p, index) => {
      const [id, name, kind, lon, lat] = p.row;
      if (shelter && (id === shelter[0] || id === linkedWater?.row[0])) return null;
      const [x, y] = view.screen([lon, lat]);
      const active = selected === id;
      return <g key={id} transform={'translate(' + x + ',' + y + ')'} className="map-pin" role="button"
        tabIndex={picking ? -1 : 0} aria-label={KINDS[kind][0] + ' ' + name} aria-pressed={active}
        onClick={e => { if (!picking) { e.stopPropagation(); onSelect(id); } }}
        onKeyDown={e => { if (!picking && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onSelect(id); } }}>
        <title>{name}</title><circle r="12" fill="transparent" />
        {active && <circle r="10" fill="none" stroke="#172c25" strokeWidth="2" />}
        <circle r={active ? 7.5 : 6.5} fill={KINDS[kind][1]} stroke="white" strokeWidth="1.4"/>
        <text className="pin-number" y=".5">{index === mapPinLimit ? selectedIndex + 1 : index + 1}</text>
      </g>;
    })}
    <g pointerEvents="none" transform={'translate(' + mapWidth / 2 + ',' + mapHeight / 2 + ')'}>
      <circle r="9" fill="#3276bd" opacity=".19"/><circle r="4.8" fill="#2a68aa" stroke="white" strokeWidth="2"/>
    </g>
    {shelter && linkedWater && <WaterConnection view={view} shelter={shelter} water={linkedWater} picking={picking}
      onShelter={() => onSelect(shelter[0])} onWater={() => {
        if (shortlist.some(pin => pin.row[0] === linkedWater.row[0])) onSelect(linkedWater.row[0]);
        else document.getElementById('linked-water-detail')?.focus();
      }}/>}
    <g className="map-compass" transform="translate(382,16)" aria-hidden="true"><text textAnchor="middle" y="0">N</text><path d="M0 4L-3.5 14L0 12L3.5 14Z" fill="#446056"/></g>
    <g className="map-scale" transform="translate(12,237)" aria-hidden="true">
      <path d={'M0 -3V0h' + (radius / 2 / view.metersPerPixel) + 'v-3'} fill="none" stroke="#425a50" strokeWidth="1.2" />
      <text y="-5">{radius < 2000 ? radius / 2 + ' m' : radius / 2000 + ' km'}</text>
    </g>
  </svg>;
}
const MapBase = memo(function MapBase({ view, shapes, streets }: { view: ReturnType<typeof viewport>; shapes: Shape[]; streets: StreetData | null }) {
  const roadIndex = useMemo(() => indexRoads(streets?.ways ?? []), [streets]);
  function path(points: Coordinates[]) {
    let result = '';
    for (const point of points) {
      const [x, y] = view.screen(point);
      result += (result ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
    }
    return result;
  }
  const visible = shapes.filter(s => overlaps(view.bounds, s.bounds));
  const roadData = streets && overlaps(view.bounds, streets.bounds) ? streets : null;
  const roadGroups = { major: '', street: '', path: '' };
  const labels: { name: string; x: number; y: number }[] = [];
  function label(name: string, xy: Coordinates, avoidCenter: boolean) {
    const [x, y] = view.screen(xy);
    if (x < 35 || x > 355 || y < 22 || y > 224 || (avoidCenter && Math.abs(x - 200) < 35 && Math.abs(y - 125) < 14)) return;
    if (labels.some(l => l.name === name || (Math.abs(x - l.x) < 68 && Math.abs(y - l.y) < 23))) return;
    labels.push({ name, x, y });
  }
  for (const s of visible) label(s.name, s.center, false);
  if (roadData) for (const way of visibleRoads(roadIndex, view)) {
    roadGroups[way.class] += path(way.points);
    if (way.class === 'major' && way.name && labels.length < 11) label(way.name, way.points[Math.floor(way.points.length / 2)], true);
  }
  return <g pointerEvents="none">
    <rect width={mapWidth} height={mapHeight} fill="#e5ece7"/>
    {visible.map(shape => <path key={shape.name + shape.center.join(',')} d={shape.polygons.map(poly => poly.map(ring => path(ring) + 'Z').join('')).join('')}
      fill="#eff1e6" fillRule="evenodd" stroke="#b9c9b8" strokeWidth="1" />)}
    {roadData && <>
      <path d={roadGroups.path} fill="none" stroke="#c9c6b7" strokeWidth=".75" strokeDasharray="1.6 1.5" />
      <path d={roadGroups.street} fill="none" stroke="#fff" strokeWidth="1.7" />
      <path d={roadGroups.major} fill="none" stroke="#d1bd83" strokeWidth="3.2" /><path d={roadGroups.major} fill="none" stroke="#f7ebc8" strokeWidth="1.9" />
    </>}
    {labels.map(l => <text className="area-label" key={l.name} x={l.x} y={l.y}>{l.name}</text>)}
  </g>;
});
