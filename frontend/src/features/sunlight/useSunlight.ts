import { useEffect, useMemo, useState } from 'react';
import type { Point } from '../../shared/types';
import { getSunlight } from './solar';

export function useSunlight(point: Point | null) {
  const [now, setNow] = useState(() => new Date());
  const latitude = point?.latitude;
  const longitude = point?.longitude;

  useEffect(() => {
    if (latitude === undefined || longitude === undefined) return;
    const refresh = () => { if (!document.hidden) setNow(new Date()); };
    refresh();
    const timer = window.setInterval(refresh, 30_000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [latitude, longitude]);

  return useMemo(() => latitude === undefined || longitude === undefined
    ? null : getSunlight({ latitude, longitude }, now), [latitude, longitude, now]);
}
