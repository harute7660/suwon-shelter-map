import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Feature, MultiPolygon, Point, Polygon, Position } from 'geojson';
import type { GeoJSONSourceDiff, Map as MapLibreMap } from 'maplibre-gl';
import { loadBuildingUsePoints } from './buildingUsePoints';
import { BUILDING_ROLE_SOURCE, buildingLookupBounds, classifyBuildingFootprints, watchBuildingRoles } from './buildingRoleEvidence';

vi.mock('./buildingUsePoints', () => ({ loadBuildingUsePoints: vi.fn() }));

const box = { west: 126.97, south: 37.55, east: 127, north: 37.57 };
const ring = (x: number, y: number, size: number): Position[] => [[x, y], [x+size, y], [x+size, y+size], [x, y+size], [x, y]];
const first = ring(126.972, 37.551, .001);
const second = ring(126.974, 37.551, .001);
const buildings: Feature<MultiPolygon> = { type: 'Feature', id: 321, properties: {render_height: 12, render_min_height: 2},
  geometry: {type: 'MultiPolygon', coordinates: [[first], [second]]} };
function poi(kind: string, x = 126.9725, y = 37.5515, other = {}): Feature<Point> {
  return {type: 'Feature', properties: {class: kind, ...other}, geometry: {type: 'Point', coordinates: [x,y]}};
}
function land(kind: string, ...rings: Position[][]): Feature<Polygon> {
  return {type: 'Feature', properties: {class: kind}, geometry: {type: 'Polygon', coordinates: rings}};
}

describe('3D building role evidence', () => {
  it('separates unrelated polygons packed under one map tile feature ID and retains extrusion heights', () => {
    const areas = [land('residential',ring(126.970, 37.550, .008))];
    const {features} = classifyBuildingFootprints([buildings], areas, [poi('fire_station')], [], box);
    expect(features.map(f=>f.properties)).toEqual([
      {role:'civic',render_height:12,render_min_height:2},
      {role:'residential',render_height:12,render_min_height:2}]);
  });
  it('keeps exact building use ahead of district zoning and returns unknown on conflicting tags for the same footprint', () => {
    const tagged = [{longitude:126.9723, latitude:37.5512, role:'industrial' as const}];
    const evidence = [land('retail',ring(126.971,37.550, .003))];
    const match = classifyBuildingFootprints([buildings],evidence,[],tagged,box);
    expect(match.features.map(f=>f.properties?.role)).toEqual(['industrial', 'unknown']);
    expect(classifyBuildingFootprints([buildings],evidence,[],[...tagged,{...tagged[0],role:'civic'}],box).features.map(f=>f.properties?.role)).toEqual(['unknown', 'unknown']);
  });
  it('excludes POIs on the boundary, in a courtyard, nearby, or below ground', () => {
    const withHole: Feature<Polygon> = {type:'Feature', properties:{render_height:12},
      geometry:{type:'Polygon',coordinates:[first,ring(126.9723,37.5513,.0004)]}};
    const evidence = [poi('police'),poi('police',126.972,37.5515),poi('town_hall',126.9745,37.5515),
      poi('railway',126.9722,37.5511,{subclass:'subway'}),poi('railway',126.9722,37.5511,{subclass:'station',layer:-1})];
    expect(classifyBuildingFootprints([withHole],[],evidence,[],box).features.map(f=>f.properties?.role)).toEqual(['unknown']);
  });
  it('excludes nearby bus stops and shops, supports a station and deduplicates duplicate tile footprints', () => {
    const evidence = [poi('railway',126.9728,37.5515,{subclass:'station'}),poi('bus',126.9745,37.5515,{subclass:'bus_stop'}),
      poi('shop',126.9744,37.5513)];
    expect(classifyBuildingFootprints([buildings,buildings],[],evidence,[],box).features.map(f=>f.properties?.role)).toEqual(['transit','unknown']);
  });
  it('keeps buildings crossing the edge of a district unclassified and skips unrelated source classes', () => {
    const districts = [land('residential',ring(126.9725,37.5505,.001)),land('pitch',ring(126.970,37.550,.010))];
    expect(classifyBuildingFootprints([buildings],districts,[],[],box).features.map(f=>f.properties?.role)).toEqual(['unknown','unknown']);
  });
  it('does not fill a footprint surrounding a hole in an otherwise matching land parcel', () => {
    const parcel = land('industrial', ring(126.971, 37.550, .0025), ring(126.9723, 37.5513, .0002));
    expect(classifyBuildingFootprints([buildings], [parcel], [], [], box).features.map(f=>f.properties?.role)).toEqual(['unknown','unknown']);
  });
  it('loads the entire visible footprint at high zoom without expanding to unrelated polygons in its tile feature', () => {
    const sliver = { west: 126.9721, south: 37.5511, east: 126.9722, north: 37.5512 };
    const lookup = buildingLookupBounds([buildings], sliver);
    expect(lookup.west).toBe(126.972);
    expect(lookup.east).toBeCloseTo(126.973, 8);
    expect(lookup.north).toBeCloseTo(37.552, 8);
  });
});

type TileEvent = { sourceId: string; sourceDataType: 'content' };
const loadPoints = vi.mocked(loadBuildingUsePoints);
const nextTick = () => new Promise<void>(resolve => setTimeout(resolve, 0));
const makeSource = () => ({ updateData: vi.fn<(_diff: GeoJSONSourceDiff) => Promise<void>>().mockResolvedValue(undefined) });

function watchMap() {
  const callbacks = new Map<string, (event?: TileEvent) => void>();
  const originalTiles = {};
  const view = {
    bounds: { ...box }, zoom: 16, active: true, moving: false, loaded: true,
    source: makeSource(), buildings: [buildings] as Feature<MultiPolygon | Polygon>[],
  };
  const notify = vi.fn();
  const map = {
    getZoom: () => view.zoom,
    isMoving: () => view.moving,
    getBounds: () => ({
      getWest: () => view.bounds.west, getEast: () => view.bounds.east,
      getSouth: () => view.bounds.south, getNorth: () => view.bounds.north,
    }),
    on: (name: string, callback: (event?: TileEvent) => void) => callbacks.set(name, callback),
    off: (name: string) => callbacks.delete(name),
    getSource: (name: string) => name === BUILDING_ROLE_SOURCE ? view.source : originalTiles,
    isSourceLoaded: () => view.loaded,
    querySourceFeatures: (_source: string, options: { sourceLayer: string }) => options.sourceLayer === 'building' ? view.buildings : [],
    triggerRepaint: vi.fn(),
  };
  const stop = watchBuildingRoles(map as unknown as MapLibreMap, notify, () => view.active);
  const emit = (name: string) => callbacks.get(name)?.();
  const settle = async () => { emit('idle'); await nextTick(); };
  const tilesChanged = () => callbacks.get('sourcedata')?.({ sourceId: 'openmaptiles', sourceDataType: 'content' });
  function zoomTo(zoom: number, bounds: typeof box) {
    view.moving = true;
    emit('movestart');
    view.zoom = zoom;
    view.bounds = bounds;
    emit('move');
    view.moving = false;
    emit('moveend');
  }
  return { view, notify, settle, tilesChanged, zoomTo, callbacks, stop };
}

const widerView = {
  west: box.west - .015, east: box.east + .015,
  south: box.south - .01, north: box.north + .01,
};
const outerBuilding: Feature<Polygon> = {
  type: 'Feature', properties: { render_height: 20 },
  geometry: { type: 'Polygon', coordinates: [ring(126.954, 37.549, .002)] },
};

describe('building colour continuity during navigation', () => {
  beforeEach(() => { loadPoints.mockReset().mockResolvedValue([]); });

  it('waits for the initial tiles and worker, then keeps the colour mesh during a zoom out and back', async () => {
    const { view, settle, notify, zoomTo, tilesChanged, callbacks, stop } = watchMap();
    let finishUpload!: () => void;
    const holdUpload = () => new Promise<void>(resolve => { finishUpload = resolve; });
    view.source.updateData.mockImplementationOnce(holdUpload);
    view.loaded = false;
    await settle();
    expect(view.source.updateData).not.toHaveBeenCalled();
    view.loaded = true;
    await settle();
    expect(view.source.updateData).toHaveBeenCalledOnce();
    expect(notify).not.toHaveBeenCalled();
    finishUpload();
    await nextTick();
    expect(notify.mock.calls).toEqual([[true]]);

    zoomTo(15, widerView);
    view.buildings = [];
    tilesChanged();
    await settle();
    expect(notify.mock.calls).toEqual([[true]]);
    expect(view.source.updateData).toHaveBeenCalledOnce();

    view.buildings = [buildings, outerBuilding];
    view.source.updateData.mockImplementationOnce(holdUpload);
    tilesChanged();
    await settle();
    expect(view.source.updateData.mock.calls[1][0].add).toHaveLength(1);
    expect(view.source.updateData.mock.calls[1][0].remove).toBeUndefined();
    zoomTo(16, box);
    expect(notify.mock.calls).toEqual([[true]]);
    finishUpload();
    await nextTick();
    await settle();
    expect(notify.mock.calls).toEqual([[true]]);
    // The upload finished after the return gesture started. The next diff must
    // remove its assigned ID, or the worker will retain a stale building.
    const uploadedId = view.source.updateData.mock.calls[1][0].add![0].id;
    expect(view.source.updateData.mock.calls[2][0]).toEqual({ remove: [uploadedId] });
    stop();
    expect(callbacks.size).toBe(0);
  });

  it('does not upload an unchanged source for a small pan, tile events or a round trip below the building zoom', async () => {
    const { view, settle, tilesChanged, zoomTo, stop } = watchMap();
    await settle();
    zoomTo(16, { ...box, west: box.west + .001 });
    tilesChanged();
    await settle();
    expect(view.source.updateData).toHaveBeenCalledOnce();
    zoomTo(13, widerView);
    await settle();
    zoomTo(16, box);
    await settle();
    expect(view.source.updateData).toHaveBeenCalledOnce();
    stop();
  });

  it('keeps a confirmed building colour if the tag index fails, and updates on a later successful lookup', async () => {
    const { view, settle, notify, tilesChanged, zoomTo, stop } = watchMap();
    const point = { longitude: 126.9725, latitude: 37.5515, role: 'transit' as const };
    loadPoints.mockResolvedValue([point]);
    await settle();
    expect(view.source.updateData.mock.calls[0][0].add?.map(item => item.properties?.role)).toEqual(['transit', 'unknown']);

    zoomTo(15, widerView);
    loadPoints.mockRejectedValueOnce(new Error('temporary network failure'));
    view.buildings = [buildings, outerBuilding];
    tilesChanged();
    await settle();
    expect(view.source.updateData).toHaveBeenCalledOnce();
    expect(notify.mock.calls).toEqual([[true]]);

    tilesChanged();
    await settle();
    expect(view.source.updateData.mock.calls[1][0].add).toHaveLength(1);
    expect(view.source.updateData.mock.calls[1][0].update).toBeUndefined();
    expect(notify.mock.calls).toEqual([[true]]);
    stop();
  });

  it('falls back after a distant pan and rehydrates the classified data if the style creates a new source', async () => {
    const { view, settle, notify, zoomTo, stop } = watchMap();
    await settle();
    zoomTo(16, { ...box, west: box.west + .5, east: box.east + .5 });
    expect(notify).toHaveBeenLastCalledWith(false);
    zoomTo(16, box);
    view.source = makeSource();
    await settle();
    expect(view.source.updateData.mock.calls[0][0].add).toHaveLength(2);
    expect(notify).toHaveBeenLastCalledWith(true);
    stop();
  });
});
