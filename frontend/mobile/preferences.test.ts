import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadMapPreferences, saveMapPreferences } from './preferences';
import type { MapPreferences } from './preferences';

describe('Android offline map preferences', () => {
  let raw: string | null;
  beforeEach(() => {
    raw = null;
    vi.stubGlobal('localStorage', {
      getItem: () => raw,
      setItem: (_: string, value: string) => { raw = value; },
    });
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  const initial = { region: null, radius: 2000, kinds: ['shelter', 'water'] };
  const region = { name: '경기도 수원시 영통구 광교1동 중심', point: [127.04, 37.29] as [number, number] };
  it('restores the administrative center and preserves deliberately empty filters', () => {
    const prefs: MapPreferences = { region, radius: 500, kinds: [] };
    saveMapPreferences(prefs);
    expect(loadMapPreferences()).toEqual(prefs);
  });
  it('keeps supported filters and falls back for individual invalid fields', () => {
    raw = JSON.stringify({ region: { name: region.name, point: [127, 90] }, radius: 9999999, kinds: ['water', 'water', 'retired'] });
    expect(loadMapPreferences()).toEqual({ ...initial, kinds: ['water'] });
    raw = JSON.stringify({ region, kinds: ['unknown'] });
    expect(loadMapPreferences()).toEqual({ ...initial, region });
  });
  it('does not restore a GPS reading or a map tap as the last selected region', () => {
    for (const name of ['기기 위치 · 오차 약 5 m', '지도에서 찍은 위치']) {
      raw = JSON.stringify({ region: { ...region, name }, radius: 1000 });
      expect(loadMapPreferences()).toEqual({ ...initial, radius: 1000 });
    }
  });
  it('starts at campus after upgrading from an installation without map settings or with corrupt data', () => {
    expect(loadMapPreferences()).toEqual(initial);
    raw = '{';
    expect(loadMapPreferences()).toEqual(initial);
  });
  it('remains usable when the WebView refuses reads or writes', () => {
    const denied = () => { throw new Error('Storage unavailable'); };
    vi.stubGlobal('localStorage', { getItem: denied, setItem: denied });
    expect(loadMapPreferences()).toEqual(initial);
    expect(() => saveMapPreferences({ region, radius: 5000, kinds: ['pharmacy'] })).not.toThrow();
  });
});
