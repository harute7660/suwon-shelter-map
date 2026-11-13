import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Point } from '../../shared/types';
import { collectionBounds, EMPTY_REGIONS, fetchRegions, filterDistricts, nearestProvince } from './distribution';
import type { RegionCategory, RegionCollection, RegionFeature, RegionMetric } from './types';

export function useDistribution(enabled: boolean, origin: Point | null) {
  const [index, setIndex] = useState<RegionCollection | null>(null);
  const [province, setProvinceState] = useState('');
  const [query, setQuery] = useState('');
  const [parent, setParent] = useState<RegionFeature | null>(null);
  const [selected, setSelected] = useState<RegionFeature | null>(null);
  const [dongs, setDongs] = useState<RegionCollection | null>(null);
  const [category, setCategory] = useState<RegionCategory>('shelter');
  const [metric, setMetric] = useState<RegionMetric>('count');
  const [threeD, setThreeD] = useState(() => typeof window !== 'undefined' && window.innerWidth >= 960);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const dongCache = useRef(new Map<string, RegionCollection>());
  const latestOrigin = useRef(origin); latestOrigin.current = origin;

  useEffect(() => {
    if (!enabled || index) return;
    const request = new AbortController();
    setLoading(true); setError(null);
    fetchRegions('/data/regions/index.json', request.signal).then(data => {
      if (request.signal.aborted) return;
      setIndex(data); setProvinceState(nearestProvince(data.features, latestOrigin.current));
      setLoading(false);
    }).catch(cause => {
      if (!request.signal.aborted) { setError(cause instanceof Error ? cause.message : '지역 데이터를 불러오지 못했습니다.'); setLoading(false); }
    });
    return () => request.abort();
  }, [enabled, index, attempt]);

  useEffect(() => {
    if (!enabled || !parent) return;
    const code = parent.properties.code;
    const cached = dongCache.current.get(code);
    if (cached) { setDongs(cached); setLoading(false); setError(null); return; }
    const request = new AbortController();
    setLoading(true); setError(null); setDongs(null);
    fetchRegions(`/data/regions/dongs/${encodeURIComponent(code)}.json`, request.signal).then(data => {
      if (request.signal.aborted) return;
      dongCache.current.set(code, data); setDongs(data); setLoading(false);
    }).catch(cause => {
      if (!request.signal.aborted) { setError(cause instanceof Error ? cause.message : '동별 분포를 불러오지 못했습니다.'); setLoading(false); }
    });
    return () => request.abort();
  }, [enabled, parent, attempt]);

  const provinces = useMemo(() => [...new Set(index?.features.map(feature => feature.properties.province) ?? [])].sort((a, b) => a.localeCompare(b, 'ko')), [index]);
  const collection = useMemo<RegionCollection>(() => {
    if (parent) return dongs ?? EMPTY_REGIONS;
    if (!index) return EMPTY_REGIONS;
    const features = filterDistricts(index.features, province, query);
    return { type: 'FeatureCollection', features, bbox: collectionBounds(features), meta: index.meta };
  }, [index, province, query, parent, dongs]);
  const setProvince = useCallback((next: string) => {
    setProvinceState(next); setQuery(''); setParent(null); setSelected(null); setDongs(null); setLoading(false); setError(null);
  }, []);
  const onBack = useCallback(() => { setParent(null); setSelected(null); setDongs(null); setLoading(false); setError(null); }, []);
  const onSelect = useCallback((code: string) => {
    const feature = collection.features.find(item => item.properties.code === code);
    if (!feature) return;
    if (parent) setSelected(feature);
    else { setParent(feature); setSelected(null); setDongs(null); }
  }, [collection, parent]);
  const retry = useCallback(() => setAttempt(value => value + 1), []);
  return { index, collection, parent, selected, category, metric, threeD, setCategory, setMetric, setThreeD,
    province, provinces, setProvince, query, setQuery, onSelect, onBack, loading, error, retry, meta: index?.meta ?? null };
}

export type DistributionModel = ReturnType<typeof useDistribution>;
