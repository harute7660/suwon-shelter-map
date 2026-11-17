import { expect, it, vi } from 'vitest';
import type { Map } from 'maplibre-gl';
import { BASEMAP_STYLE, createMapFailureTracker, MAP_LOADING, watchMapRecovery } from './mapRecovery';

it('resolves only the failed tile, after that tile successfully loads', () => {
  const recovery = createMapFailureTracker();
  recovery.fail({ sourceId: 'basemap', tile: { state: 'errored', tileID: { key: 'tile-a' } } });
  recovery.fail({ sourceId: 'basemap', tile: { state: 'errored', tileID: { key: 'tile-b' } } });
  recovery.recover({ sourceId: 'basemap', sourceDataType: 'idle' });
  recovery.recover({ sourceId: 'basemap', sourceDataType: 'metadata' });
  recovery.recover({ sourceId: 'shelters', tile: { state: 'loaded' }, coord: { key: 'tile-a' } });
  recovery.recover({ sourceId: 'basemap', tile: { state: 'errored' }, coord: { key: 'tile-a' } });
  expect(recovery.pending).toBe(true);
  recovery.recover({ sourceId: 'basemap', tile: { state: 'loaded' }, coord: { key: 'tile-a' } });
  expect(recovery.pending).toBe(true);
  recovery.recover({ sourceId: 'basemap', tile: { state: 'loaded' }, coord: { key: 'tile-b' } });
  expect(recovery.pending).toBe(false);
});

it('does not treat visibility/idle or unrelated source data as recovery from metadata failure', () => {
  const recovery = createMapFailureTracker();
  recovery.fail({ sourceId: 'basemap' });
  recovery.recover({ sourceId: 'shelters', sourceDataType: 'content' });
  recovery.recover({ sourceId: 'basemap', sourceDataType: 'visibility' });
  recovery.recover({ sourceId: 'basemap', sourceDataType: 'idle' });
  recovery.recover({ sourceId: 'basemap', tile: { state: 'loaded' }, coord: { key: 'tile-a' } });
  expect(recovery.pending).toBe(true);
  recovery.recover({ sourceId: 'basemap', sourceDataType: 'metadata' });
  expect(recovery.pending).toBe(false);
});

function fixture() {
  const listeners = new globalThis.Map<string, (event: object) => void>();
  const map = { on: vi.fn((type, listener) => listeners.set(type, listener)),
    off: vi.fn((type, listener) => { if (listeners.get(type) === listener) listeners.delete(type); }), setStyle: vi.fn() };
  const notice = vi.fn();
  return { map, listeners, notice, recovery: watchMapRecovery(map as unknown as Map, notice),
    fire: (type: string, event = {}) => listeners.get(type)?.(event) };
}

it('clears initial loading at idle, retains unknown errors until dismiss/retry, and cleans listeners', () => {
  const { map, recovery, fire, notice, listeners } = fixture();
  fire('idle');
  expect(notice).toHaveBeenLastCalledWith(null);
  fire('error');
  fire('idle');
  fire('sourcedata', { sourceId: 'basemap', sourceDataType: 'content', isSourceLoaded: true });
  expect(notice.mock.lastCall?.[0].kind).toBe('error');
  recovery.dismiss();
  expect(notice).toHaveBeenLastCalledWith(null);
  fire('error');
  recovery.retry();
  expect(notice).toHaveBeenLastCalledWith(MAP_LOADING);
  expect(map.setStyle).toHaveBeenCalledExactlyOnceWith(BASEMAP_STYLE, { diff: false });
  fire('idle');
  expect(notice).toHaveBeenLastCalledWith(null);
  recovery.dispose();
  expect(listeners.size).toBe(0);
  expect(map.off).toHaveBeenCalledTimes(3);
});

it('does not clear failed retries just because the map becomes idle', () => {
  const { recovery, fire, notice } = fixture();
  fire('error', { sourceId: 'basemap', tile: { tileID: { key: 'a' } } });
  recovery.retry();
  fire('error', { sourceId: 'basemap', tile: { tileID: { key: 'a' } } });
  fire('idle');
  fire('sourcedata', { sourceId: 'basemap', sourceDataType: 'idle', isSourceLoaded: true });
  expect(notice.mock.lastCall?.[0].kind).toBe('error');
  fire('sourcedata', { sourceId: 'basemap', coord: { key: 'a' }, tile: { state: 'loaded' } });
  expect(notice).toHaveBeenLastCalledWith(null);
});
