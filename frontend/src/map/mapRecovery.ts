import type { ErrorEvent, Map, MapSourceDataEvent } from 'maplibre-gl';

export const BASEMAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';
export type MapNotice = { kind: 'loading' | 'error' | 'hint' | 'fatal'; message: string };
export const MAP_LOADING: MapNotice = { kind: 'loading', message: '지도를 불러오는 중…' };

type RecoveryEvent = {
  sourceId?: string;
  sourceDataType?: string;
  coord?: { key: string };
  tile?: { state?: string; tileID?: { key: string } };
};

/** Idle/loaded also include failed tiles. Only matching successful data resolves a failure. */
export function createMapFailureTracker() {
  const failures = new globalThis.Map<string, Set<string>>();
  let unknownFailure = false;
  const tileKey = (event: RecoveryEvent) => event.coord?.key ?? event.tile?.tileID?.key;
  return {
    get pending() { return unknownFailure || failures.size > 0; },
    fail(event: RecoveryEvent) {
      if (!event.sourceId) { unknownFailure = true; return; }
      const pending = failures.get(event.sourceId) ?? new Set<string>();
      const key = tileKey(event);
      pending.add(key === undefined ? 'source' : `tile:${key}`);
      failures.set(event.sourceId, pending);
    },
    recover(event: RecoveryEvent) {
      if (!event.sourceId) return false;
      const pending = failures.get(event.sourceId);
      if (!pending) return false;
      const key = tileKey(event);
      let recovered = false;
      if (key !== undefined && event.tile?.state === 'loaded') recovered = pending.delete(`tile:${key}`);
      else if (!event.tile && (event.sourceDataType === 'metadata' || event.sourceDataType === 'content')) {
        recovered = pending.delete('source');
      }
      if (!pending.size) failures.delete(event.sourceId);
      return recovered;
    },
    clear() { failures.clear(); unknownFailure = false; },
  };
}

export function watchMapRecovery(map: Map, onNotice: (notice: MapNotice | null) => void) {
  const failures = createMapFailureTracker();
  let loading = true;
  const onError = (event: ErrorEvent & RecoveryEvent) => {
    failures.fail(event);
    onNotice({ kind: 'error', message: '일부 지도 데이터를 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.' });
  };
  const onSourceData = (event: MapSourceDataEvent) => {
    if (failures.recover(event) && !failures.pending) {
      loading = false;
      onNotice(null);
    }
  };
  const onIdle = () => {
    if (loading && !failures.pending) { loading = false; onNotice(null); }
  };
  map.on('error', onError);
  map.on('sourcedata', onSourceData);
  map.on('idle', onIdle);
  return {
    retry() {
      failures.clear(); loading = true; onNotice(MAP_LOADING);
      // Reload metadata/sprites as well as tiles; camera and React state stay intact.
      try { map.setStyle(BASEMAP_STYLE, { diff: false }); }
      catch (error) { onError({ error } as ErrorEvent); }
    },
    dismiss() { failures.clear(); loading = false; onNotice(null); },
    dispose() {
      map.off('error', onError);
      map.off('sourcedata', onSourceData);
      map.off('idle', onIdle);
    },
  };
}
