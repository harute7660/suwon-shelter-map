import type { Map } from 'maplibre-gl';

const SOURCE = 'terrain-dem';
const SHADE = 'terrain-hillshade';

/** Preview only: real ground elevation, separate from statistical region columns. */
export function setGroundTerrain(map: Map, enabled: boolean) {
  if (!enabled) {
    if (map.getTerrain()) map.setTerrain(null);
    if (map.getLayer(SHADE)) map.setLayoutProperty(SHADE, 'visibility', 'none');
    return;
  }
  if (!map.getSource(SOURCE)) map.addSource(SOURCE, {
    type: 'raster-dem',
    tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
    encoding: 'terrarium', tileSize: 256, maxzoom: 15,
    attribution: '<a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noreferrer">Terrain Tiles</a> · <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noreferrer">elevation sources</a>',
  });
  if (!map.getLayer(SHADE)) {
    const overlay = map.getStyle().layers.find(layer =>
      layer.id === 'buildings-3d' || layer.type === 'symbol');
    map.addLayer({ id: SHADE, type: 'hillshade', source: SOURCE,
      paint: { 'hillshade-exaggeration': .3, 'hillshade-shadow-color': '#405548',
        'hillshade-highlight-color': '#fff8e8', 'hillshade-accent-color': '#697b68' },
    }, overlay?.id);
  }
  map.setLayoutProperty(SHADE, 'visibility', 'visible');
  // No height exaggeration: a hillside's elevation and a building's height stay distinct.
  if (!map.getTerrain()) map.setTerrain({ source: SOURCE, exaggeration: 1 });
}
