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

type WaterProps = { status: 'loading' | 'error' | 'ready'; water: Nearby | null; onRetry: () => void };
export function NearbyWater({ status, water, onRetry }: WaterProps) {
  return <section id="linked-water-detail" tabIndex={-1} className="pocket-water" aria-label="대피소 근처 급수시설" aria-live="polite">
    <h3>이 대피소에서 가까운 급수시설</h3>
    {status === 'loading' && <p>반경 500m 안의 시설을 찾는 중…</p>}
    {status === 'error' && <p>내장 급수 자료를 읽지 못했어요.
      {' '}<button type="button" onClick={onRetry}>다시 읽기</button></p>}
    {status === 'ready' && (water ? <>
      <p><strong>{water.row[1]}</strong><span>직선 {formatDistance(water.distance)}</span></p>
      {water.row[5] && <small>{water.row[5]}</small>}
      <small>음용 가능 여부는 현장 안내를 확인하세요.</small>
    </> : <p>대피소 기준 직선 500m 안에는 등록된 급수시설이 없어요.</p>)}
  </section>;
}
