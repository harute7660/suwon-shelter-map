import { useEffect, useState } from 'react';
import { asset, cellFiles, formatDistance, nearby, radiusBounds } from './offline';
import type { Coordinates, Manifest, Nearby, Row } from './offline';
import './nearbyWater.css';

export async function nearestWater(shelter: Row, cells: Manifest['cells'], read = asset<Row[]>) {
  const center: Coordinates = [shelter[3], shelter[4]];
  const radius = 500;
  const files = cellFiles(cells, radiusBounds(center, radius), ['water']);
  const groups = await Promise.all(files.map(file => read(file)));
  return nearby(groups.flat(), center, radius, ['water'])[0] ?? null;
}

type Result = { status: 'loading' | 'error' } | { status: 'ready'; water: Nearby | null };

export function NearbyWater({ shelter, cells }: { shelter: Row; cells: Manifest['cells'] }) {
  const [result, setResult] = useState<Result>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setResult({ status: 'loading' });
    nearestWater(shelter, cells).then(water => {
      if (active) setResult({ status: 'ready', water });
    }).catch(() => {
      if (active) setResult({ status: 'error' });
    });
    return () => { active = false; };
  }, [shelter, cells, attempt]);

  return <section className="pocket-water" aria-label="대피소 근처 급수시설" aria-live="polite">
    <h3>이 대피소에서 가까운 급수시설</h3>
    {result.status === 'loading' && <p>반경 500m 안의 시설을 찾는 중…</p>}
    {result.status === 'error' && <p>내장 급수 자료를 읽지 못했어요.
      {' '}<button type="button" onClick={() => setAttempt(n => n + 1)}>다시 읽기</button></p>}
    {result.status === 'ready' && (result.water ? <>
      <p><strong>{result.water.row[1]}</strong><span>직선 {formatDistance(result.water.distance)}</span></p>
      {result.water.row[5] && <small>{result.water.row[5]}</small>}
      <small>음용 가능 여부는 현장 안내를 확인하세요.</small>
    </> : <p>대피소 기준 직선 500m 안에는 등록된 급수시설이 없어요.</p>)}
  </section>;
}
