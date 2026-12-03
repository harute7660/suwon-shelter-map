import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import * as ml from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { BUILDING_USES } from '../src/map/buildingUsePalette';
import { detailLayers, detailStyle } from './detailMapStyle';
import type { FacilityMapProps } from './FacilityMap';
import { formatDistance, KINDS, radiusBounds, type Coordinates, type Row } from './offline';
import { mapPinLimit } from './mapPins';
import './detailMap.css';

ml.setWorkerUrl(workerUrl);

function coords(row: Row): Coordinates { return [row[3],row[4]]; }
function range(center: Coordinates, radius: number) {
  const [west,south,east,north] = radiusBounds(center,radius);
  return new ml.LngLatBounds([west,south],[east,north]);
}
function line(points: Coordinates[]): GeoJSON.FeatureCollection<GeoJSON.LineString> {
  return {type:'FeatureCollection', features: points.length ? [{type:'Feature', properties:{}, geometry:{type:'LineString',coordinates:points}}] : []};
}
function circle(center: Coordinates, radius: number) {
  const bounds = range(center,radius);
  return Array.from({length:97}, (_,i): Coordinates => {
    const angle = Math.PI * 2 * i / 96;
    return [center[0] + Math.cos(angle) * (bounds.getEast()-center[0]), center[1] + Math.sin(angle) * (bounds.getNorth()-center[1])];
  });
}

// DOM markers keep the numbered locations accessible to keyboard and TalkBack.
function Pin({map,point,className,children}: {map:ml.Map;point:Coordinates;className:string;children:ReactNode}) {
  const [element] = useState(() => document.createElement('div'));
  const marker = useRef<ml.Marker | null>(null);
  const [lng,lat]=point;
  useEffect(() => {
    marker.current = new ml.Marker({element,rotationAlignment:'viewport',pitchAlignment:'viewport'}).setLngLat([lng,lat]).addTo(map);
    return () => { marker.current?.remove(); marker.current=null; };
    // Changing coordinates moves the existing marker in the next effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[map,element]);
  useEffect(() => {marker.current?.setLngLat([lng,lat]);},[lng,lat]);
  useEffect(() => {
    element.classList.add('om-marker',className);
    return () => element.classList.remove('om-marker',className);
  },[className,element]);
  return createPortal(children,element);
}

type Props = FacilityMapProps & {onUnavailable:() => void};
export default function DetailedMap(props: Props) {
  const {center, radius, selected, linkedWater, mapPins, night=false, picking}=props;
  const [lng,lat]=center;
  const propsRef=useRef(props);
  propsRef.current=props;
  const host=useRef<HTMLDivElement>(null);
  const [map,setMap]=useState<ml.Map | null>(null);
  const [tilted,setTilted]=useState(false);
  const [legend,setLegend]=useState(false);
  const shelter=linkedWater ? mapPins.pins.find(p => p.row[0]===selected && p.row[2]==='shelter')?.row : undefined;
  const water=shelter ? linkedWater?.row : undefined;
  const focused=shelter && water ? [shelter[0],water[0]].join('|') : '';
  const viewRef=useRef({shelter,water});
  const previousViewport=useRef<{map: ml.Map; lng: number; lat: number; radius: number} | null>(null);
  viewRef.current={shelter,water};

  useEffect(() => {
    let active=true;
    let instance:ml.Map | undefined;
    const request = new AbortController();
    async function open() {
      try {
        const response = await fetch('/data/basemap/metadata.json',{signal:request.signal});
        if(!response.ok || !(await response.json()).available) throw new Error('offline tiles missing');
        if(!active || !host.current) return;
        const initial = propsRef.current;
        const bounds=range(initial.center,initial.radius);
        instance=new ml.Map({container:host.current,style:detailStyle(!!initial.night),center:initial.center,
          bounds,fitBoundsOptions:{padding:20}, maxBounds:[[123.7,32],[132.5,39.9]],minZoom:5,maxZoom:19,
          maxPitch:65,renderWorldCopies:false,pitchWithRotate:false,attributionControl:false,localIdeographFontFamily:'sans-serif',
          maxTileCacheSize:72,canvasContextAttributes:{antialias:false},fadeDuration:0});
        const current = instance;
        current.addControl(new ml.ScaleControl({maxWidth:76,unit:'metric'}),'bottom-left');
        current.on('click',e=>{if(propsRef.current.picking) propsRef.current.onPick([e.lngLat.lng,e.lngLat.lat]);});
        current.on('load',()=>{if(active) setMap(current);});
        current.on('error',e=>{
          // A missing or corrupt archive must never leave a blank interactive area.
          if(active && 'sourceId' in e && e.sourceId==='korea' && !current.querySourceFeatures('korea',{sourceLayer:'road'}).length) propsRef.current.onUnavailable();
        });
        current.on('webglcontextlost',()=>{if(active) propsRef.current.onUnavailable();});
      } catch { if(active) propsRef.current.onUnavailable(); }
    }
    void open();
    return () => {active=false; request.abort(); instance?.remove();};
  },[]);

  useEffect(() => {
    if(!map) return;
    for(const layer of detailLayers(night)) if('paint' in layer && layer.paint) {
      for(const [key,value] of Object.entries(layer.paint)) map.setPaintProperty(layer.id,key as Parameters<ml.Map['setPaintProperty']>[1],value);
    }
  },[map,night]);
  useEffect(()=>{
    if(!map) return;
    map.setLayoutProperty('buildings-3d','visibility',tilted?'visible':'none');
    map.setLayoutProperty('footprints','visibility',tilted?'none':'visible');
  },[map,tilted]);
  useEffect(()=>{
    if(!map) return;
    const point:Coordinates=[lng,lat];
    const bounds=range(point,radius);
    map.getSource<ml.GeoJSONSource>('radius')?.setData(line(circle(point,radius)));
    const {shelter,water}=viewRef.current;
    let link:Coordinates[]=[];
    if(shelter && water) link=[coords(shelter),coords(water)];
    map.getSource<ml.GeoJSONSource>('link')?.setData(line(link));
    const last=previousViewport.current;
    previousViewport.current={map,lng,lat,radius};
    const camera={bearing:map.getBearing(),pitch:map.getPitch(),duration:0};
    if(!last || last.map!==map || last.lng!==lng || last.lat!==lat || last.radius!==radius) {
      link.forEach(p=>bounds.extend(p));
      map.fitBounds(bounds,{...camera,padding:20});
    } else if(link.length) {
      const canvas=map.getContainer();
      const inside=link.every(p=>{
        const {x,y}=map.project(p);
        return x>=35 && x<=canvas.clientWidth-35 && y>=30 && y<=canvas.clientHeight-30;
      });
      if(!inside) map.fitBounds(new ml.LngLatBounds(link[0],link[1]),{...camera,padding:38,maxZoom:map.getZoom()});
    }
  },[map,lng,lat,radius,focused]);

  function toggle3D() {
    if(!map) return;
    const next=!tilted;
    setTilted(next);
    if(!next) setLegend(false);
    map.easeTo(next ? {pitch:52,bearing:map.getBearing() || -16,zoom:Math.max(15.7,map.getZoom()),duration:370} :
      {pitch:0,bearing:0,duration:320});
  }
  function select(id:string) {
    if(picking) return;
    if(id===water?.[0] && !mapPins.pins.some(p=>p.row[0]===id)) {
      document.getElementById('linked-water-detail')?.focus();
    } else props.onSelect(id);
  }
  function pin(row:Row,number:number|string,active:boolean) {
    return <Pin map={map!} point={coords(row)} key={row[0]} className={active?'om-active':'om-place'}>
      <button type="button" className="om-pin" style={{backgroundColor: KINDS[row[2]][1]}} aria-label={KINDS[row[2]][0]+' '+row[1]}
        aria-pressed={active} tabIndex={picking?-1:0} onClick={e=>{e.stopPropagation();select(row[0]);}}>{number}</button>
    </Pin>;
  }
  return <div className={'offline-detail-map'+(night?' is-night':'')+(picking?' is-picking':'')} aria-label="오프라인 시설 지도" role="group">
    <div ref={host} className="om-canvas"/>
    {map && <>
      <div className="om-tools">
        <button type="button" aria-label="지도 확대" onClick={()=>map.zoomIn({duration:160})}>＋</button>
        <button type="button" aria-label="지도 축소" onClick={()=>map.zoomOut({duration:160})}>−</button>
        <button type="button" aria-pressed={tilted} aria-label={tilted?'2D 지도 보기':'3D 건물 보기'} onClick={toggle3D}>{tilted?'2D':'3D'}</button>
        <button type="button" aria-label="출발 위치로 돌아가기" onClick={()=>map.fitBounds(range(center,radius),{padding:18,duration:240,bearing:map.getBearing(),pitch:map.getPitch()})}>◎</button>
      </div>
      <Pin map={map} point={center} className="om-origin"><span aria-label="출발 위치"/></Pin>
      {mapPins.pins.map(({row},i)=>(shelter?.[0]===row[0] || water?.[0]===row[0]) ? null :
        pin(row,i===mapPinLimit ? mapPins.selectedIndex+1:i+1,row[0]===selected))}
      {shelter && water && linkedWater && <>
        {pin(shelter,'대피소',true)}{pin(water,'급수',true)}
        <Pin map={map} point={[(shelter[3]+water[3])/2,(shelter[4]+water[4])/2]} className="om-distance">
          <span>직선 {formatDistance(linkedWater.distance)}</span>
        </Pin>
      </>}
      {tilted && <div className="om-legend">
        {legend && <div className="om-key"><ul>{BUILDING_USES.map(use=><li key={use.id}><i style={{background:night?use.night:use.day}}/>{use.label}</li>)}</ul>
          <p>건물 태그가 없으면 주변 부지의 용도를 참고합니다. 높이·층수가 모두 없으면 5m로 표시합니다.</p></div>}
        <button type="button" aria-expanded={legend} onClick={()=>setLegend(!legend)}>건물 색상 {legend?'⌄':'⌃'}</button>
      </div>}
    </>}
    <small className="om-credit">© OpenStreetMap contributors</small>
  </div>;
}
