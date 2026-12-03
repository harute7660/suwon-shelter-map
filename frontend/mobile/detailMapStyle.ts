import type { ExpressionSpecification, LayerSpecification, StyleSpecification } from 'maplibre-gl';
import { BUILDING_USES } from '../src/map/buildingUsePalette';

const major = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link'];
const foot = ['footway', 'pedestrian', 'cycleway', 'steps', 'path', 'bridleway'];

function roleColor(night: boolean): ExpressionSpecification {
  const shade = night ? 'night' : 'day';
  const [first,...others] = BUILDING_USES;
  return ['match', ['get', 'role'], first.id, first[shade], ...others.slice(0, -1).flatMap(use => [use.id, use[shade]]), BUILDING_USES[6][shade]];
}
function width(small: number, large: number): ExpressionSpecification {
  return ['interpolate', ['exponential', 1.4], ['zoom'], 7, small, 14, large, 19, large * 4];
}

export function detailLayers(night: boolean): LayerSpecification[] {
  const shade = (light: string, dark: string) => night ? dark : light;
  const roads = { source: 'korea', 'source-layer': 'road' };
  const buildings = { source: 'korea', 'source-layer': 'building' };
  const majorRoad: ExpressionSpecification = ['in', ['get', 'class'], ['literal', major]];
  const footpath: ExpressionSpecification = ['in', ['get', 'class'], ['literal', foot]];
  const labelPaint = { 'text-color': shade('#3a4741', '#edf1e9'), 'text-halo-color': shade('#faf9ed', '#1b282e'), 'text-halo-width': 1.4 };
  return [
    { id: 'background', type: 'background', paint: { 'background-color': shade('#afcfde', '#254f64') } },
    { id: 'land', type:'fill', source:'land', paint:{'fill-color':shade('#f1efe5','#242c33')} },
    { id: 'landuse', type: 'fill', source: 'korea', 'source-layer': 'landuse', paint: {
      'fill-color': ['match', ['get', 'class'], ['forest','wood','park','grass','grassland','meadow','recreation_ground','village_green','scrub','heath','nature_reserve'], shade('#d5e2ca','#30413c'),
        ['farmyard','farmland','orchard','vineyard'], shade('#e4e7ca','#38413a'), ['residential','commercial','retail','industrial'], shade('#e7e5de','#30353b'), shade('#e5e7d9','#343b3b')],
    } },
    { id: 'water', type: 'fill', source: 'korea', 'source-layer': 'water', paint: { 'fill-color': shade('#afcfde', '#254f64') } },
    { id: 'coastline', type: 'line', source: 'korea', 'source-layer': 'coastline', paint: { 'line-color': shade('#7ba9bc', '#508097'), 'line-width': width(.6,1.8) } },
    { id: 'waterway', type: 'line', source: 'korea', 'source-layer': 'waterway', paint: { 'line-color': shade('#a4cbdc', '#3b7184'), 'line-width': width(.45,1.5) } },
    { id: 'minor-road', type: 'line', ...roads, filter: ['!', ['any', majorRoad, footpath]], paint: { 'line-color': shade('#fffdf7','#5c6263'), 'line-width': width(.3, 2.2) } },
    { id: 'major-road-edge', type: 'line', ...roads, filter: majorRoad, paint: { 'line-color': shade('#c9af7c','#88785b'), 'line-width': width(.85, 4.4) } },
    { id: 'major-road', type: 'line', ...roads, filter: majorRoad, paint: { 'line-color': shade('#f7dfad','#a99a78'), 'line-width': width(.45, 2.9) } },
    { id: 'walkway', type: 'line', ...roads, minzoom: 13, filter: footpath, paint: { 'line-color': shade('#bda087','#878477'), 'line-width': width(.25,.95), 'line-dasharray': [2,2] } },
    { id: 'rail', type: 'line', source: 'korea', 'source-layer': 'rail', paint: { 'line-color': shade('#949c99','#888d93'), 'line-width': width(.35,1.4), 'line-dasharray': [3,1] } },
    { id: 'footprints', type: 'fill', minzoom: 13, ...buildings, paint: { 'fill-color': roleColor(night), 'fill-opacity': .63, 'fill-outline-color': shade('#a2a89e','#788085') } },
    { id: 'buildings-3d', type: 'fill-extrusion', ...buildings, minzoom: 13,
      layout: { visibility: 'none' }, paint: { 'fill-extrusion-color': roleColor(night),
        'fill-extrusion-height': ['to-number', ['get', 'height'], 5], 'fill-extrusion-base': ['to-number', ['get','min_height'], 0],
        'fill-extrusion-vertical-gradient': true, 'fill-extrusion-opacity': 1 } },
    { id: 'road-names', type: 'symbol', minzoom: 14, ...roads, filter: ['has','name'], layout: {
      'symbol-placement':'line', 'symbol-spacing': 210, 'text-field':['get','name'], 'text-font':['sans-serif'], 'text-size':10, 'text-max-angle':30,
    }, paint: labelPaint },
    { id: 'place-names', type: 'symbol', source:'korea', 'source-layer':'place', layout:{
      'text-field':['get','name'], 'text-font':['sans-serif'], 'text-size': ['match',['get','class'], 'city',15,'town',13,11],
      'symbol-sort-key':['match',['get','class'],'city',1,'town',2,'suburb',3,5], 'text-padding': 5,
    }, paint: labelPaint },
    { id: 'radius-line', type:'line', source:'radius', paint:{'line-width':2, 'line-color':shade('#29352f','#ffcf60'), 'line-dasharray':[3,3]} },
    { id: 'water-link-casing', type:'line',source:'link',paint:{'line-width':5,'line-color':shade('#ffffff','#10232f')} },
    { id: 'water-link', type:'line',source:'link',paint:{'line-width':2.5,'line-color':shade('#26749b','#92dbff'),'line-dasharray':[3,2]} },
  ];
}

export function detailStyle(night: boolean): StyleSpecification {
  const empty = () => ({ type: 'FeatureCollection' as const, features: [] });
  return { version:8, transition:{duration:0,delay:0},
    light:{anchor:'map',position:[1.4,205,42],intensity:.44},
    sources:{
      korea:{ type:'vector', tiles:[window.location.origin+'/tiles/{z}/{x}/{y}.pbf'], maxzoom:14, bounds:[124,32,132.2,39.6] },
      land:{ type:'geojson',data:'/data/basemap/land.geojson',maxzoom:10 },
      radius:{type:'geojson',data:empty()},link:{type:'geojson',data:empty()},
    }, layers:detailLayers(night),
  };
}
