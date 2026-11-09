import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch } from '../../shared/api';
import type { Point, WalkingRoute } from '../../shared/types';

export function useWalkingRoutes() {
  const [routes, setRoutes] = useState<WalkingRoute[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const pending = useRef<AbortController | null>(null);
  const clear = useCallback(() => {
    pending.current?.abort(); pending.current = null;
    setRoutes([]); setBusy(false); setError(null); setCompleted(false); setSelectedId(null);
  }, []);
  useEffect(() => () => pending.current?.abort(), []);
  const compare = useCallback(async (origin: Point) => {
    if (pending.current) return;
    const controller = new AbortController(); pending.current = controller;
    setBusy(true); setError(null); setCompleted(false); setRoutes([]); setSelectedId(null);
    try {
      const result = await apiFetch<WalkingRoute[]>('/routes/compare', {
        method: 'POST', body: JSON.stringify({ origin }), signal: controller.signal,
      });
      if (pending.current === controller && !controller.signal.aborted) { setRoutes(result); setCompleted(true); }
    } catch (cause) {
      if (pending.current === controller && !controller.signal.aborted) setError(cause instanceof Error ? cause.message : '경로를 불러오지 못했습니다.');
    } finally {
      if (pending.current === controller) { pending.current = null; setBusy(false); }
    }
  }, []);
  return { routes, busy, error, completed, selectedId, setSelectedId, compare, clear };
}
