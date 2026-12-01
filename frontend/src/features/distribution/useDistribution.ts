import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Point } from '../../shared/types';
import { collectionBounds, EMPTY_REGIONS, fetchRegions, filterDistricts, nearestProvince } from './distribution';
import type { RegionCategory, RegionCollection, RegionFeature, RegionMetric, WaterShelterCollection } from './types';
import { fetchWaterShelters, filterWaterShelters } from './waterShelters';

export function useDistribution(enabled: boolean, origin: Point | null, onExplore: (dong: RegionFeature, category: RegionCategory) => void) {
  const [index, setIndex] = useState<RegionCollection | null>(null);
  const [province, setProvinceState] = useState('');
  const [query, setQuery] = useState('');
  const [parent, setParent] = useState<RegionFeature | null>(null);
  const [selected, setSelected] = useState<RegionFeature | null>(null);
  const [dongs, setDongs] = useState<RegionCollection | null>(null);
  const [countCategory, setCategory] = useState<RegionCategory>('shelter');
  const [metric, setMetric] = useState<RegionMetric>('count');
  const [threeD, setThreeD] = useState(() => typeof window !== 'undefined' && window.innerWidth >= 960);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const dongCache = useRef(new Map<string, RegionCollection>());
  const waterCache = useRef(new Map<string, WaterShelterCollection>());
  const [waterData, setWaterData] = useState<WaterShelterCollection | null>(null);
  const [waterFailure, setWaterFailure] = useState<string | null>(null);
  const [selectedWaterShelterId, setSelectedWaterShelterId] = useState<string | null>(null);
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

  useEffect(() => {
    if (!enabled || metric !== 'water_access' || !parent) return;
    const code = parent.properties.code;
    const request = new AbortController();
    setWaterFailure(null);
    const cached = waterCache.current.get(code);
    if (cached) { setWaterData(cached); return; }
    setWaterData(null);
    fetchWaterShelters(parent, request.signal).then(data => {
      if (request.signal.aborted) return;
      waterCache.current.set(code, data); setWaterData(data);
    }).catch(cause => {
      if (!request.signal.aborted) setWaterFailure(cause instanceof Error ? cause.message : '대피소를 불러오지 못했습니다.');
    });
    return () => request.abort();
  }, [enabled, metric, parent, attempt]);

  const provinces = useMemo(() => [...new Set(index?.features.map(feature => feature.properties.province) ?? [])].sort((a, b) => a.localeCompare(b, 'ko')), [index]);
  const collection = useMemo<RegionCollection>(() => {
    if (parent) return dongs ?? EMPTY_REGIONS;
    if (!index) return EMPTY_REGIONS;
    const features = filterDistricts(index.features, province, query);
    return { type: 'FeatureCollection', features, bbox: collectionBounds(features), meta: index.meta };
  }, [index, province, query, parent, dongs]);
  const setProvince = useCallback((next: string) => {
    setProvinceState(next); setQuery(''); setParent(null); setSelected(null); setDongs(null); setLoading(false); setError(null);
    setSelectedWaterShelterId(null); setWaterFailure(null);
  }, []);
  const onBack = useCallback(() => { setParent(null); setSelected(null); setDongs(null); setLoading(false); setError(null);
    setSelectedWaterShelterId(null); setWaterFailure(null); }, []);
  const onSelect = useCallback((code: string) => {
    const feature = collection.features.find(item => item.properties.code === code);
    if (!feature) return;
    setSelectedWaterShelterId(null);
    if (!parent) {
      setParent(feature); setSelected(null); setDongs(null); setWaterFailure(null);
    } else if (metric === 'water_access') {
      setSelected(feature);
    } else {
      onExplore(feature, countCategory);
    }
  }, [collection, parent, metric, countCategory, onExplore]);
  const waterDetail = metric === 'water_access' && parent !== null;
  const waterResult = useMemo(() => {
    if (!enabled || !waterDetail || !waterData || waterData.meta.district_code !== parent?.properties.code) return { data: null, error: null };
    try { return { data: filterWaterShelters(waterData, selected), error: null }; }
    catch (cause) { return { data: null, error: cause instanceof Error ? cause.message : '대피소 집계를 확인해 주세요.' }; }
  }, [enabled, waterDetail, waterData, parent, selected]);
  const waterShelters = waterResult.data;
  const waterError = waterDetail ? waterFailure ?? waterResult.error : null;
  const onSelectWaterShelter = useCallback((id: string) => {
    if (waterShelters?.features.some(feature => feature.properties.id === id)) setSelectedWaterShelterId(id);
  }, [waterShelters]);
  const onClearWaterShelter = useCallback(() => setSelectedWaterShelterId(null), []);
  const changeMetric = useCallback((value: RegionMetric) => {
    if (value === metric) return;
    setMetric(value); setSelectedWaterShelterId(null); setWaterFailure(null);
  }, [metric]);
  const clearSelected = useCallback(() => { setSelected(null); setSelectedWaterShelterId(null); }, []);
  const retry = useCallback(() => {
    if (parent) {
      dongCache.current.delete(parent.properties.code);
      waterCache.current.delete(parent.properties.code);
    }
    setAttempt(value => value + 1);
  }, [parent]);
  return { index, collection, parent, selected, category: metric === 'water_access' ? 'shelter' as const : countCategory,
    metric, threeD: waterDetail ? false : threeD, setCategory, setMetric: changeMetric, setThreeD,
    waterDetail, waterShelters, waterLoading: enabled && waterDetail && !waterShelters && !waterError,
    waterError, selectedWaterShelterId, onSelectWaterShelter, onClearWaterShelter, clearSelected,
    province, provinces, setProvince, query, setQuery, onSelect, onBack, loading, error, retry, meta: index?.meta ?? null };
}

export type DistributionModel = ReturnType<typeof useDistribution>;
