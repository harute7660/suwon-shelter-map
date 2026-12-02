import { formatDistance, mapHeight, mapWidth, viewport } from './offline';
import type { Coordinates, Nearby, Row } from './offline';

function location(row: Row): Coordinates {
  return [row[3], row[4]];
}

// Keep the origin and all ordinary results on screen even if the water facility
// is beyond the original search radius. Leave room for the endpoint labels.
export function waterViewport(center: Coordinates, radius: number, shelter?: Row, water?: Row) {
  const view = viewport(center, radius);
  if (!shelter || !water) return view;
  let scale = 1;
  for (const row of [shelter, water]) {
    const [x, y] = view.screen(location(row));
    scale = Math.max(scale, Math.abs(x - mapWidth / 2) / (mapWidth / 2 - 53),
      Math.abs(y - mapHeight / 2) / (mapHeight / 2 - 37));
  }
  return scale === 1 ? view : viewport(center, radius * scale);
}

type Props = {
  view: ReturnType<typeof viewport>; shelter: Row; water: Nearby; picking: boolean;
  onShelter: () => void; onWater: () => void;
};

export function WaterConnection({ view, shelter, water, picking, onShelter, onWater }: Props) {
  const [sx, sy] = view.screen(location(shelter));
  const [wx, wy] = view.screen(location(water.row));
  const distance = '직선 ' + formatDistance(water.distance);
  const left = sx <= wx ? -1 : 1;
  return <g className="water-connection" role="group" aria-label={shelter[1] + '에서 ' + water.row[1] + '까지 ' + distance}>
    <g pointerEvents="none">
      <line x1={sx} y1={sy} x2={wx} y2={wy} stroke="#fff" strokeWidth="4" />
      <line x1={sx} y1={sy} x2={wx} y2={wy} stroke="#235b71" strokeWidth="2" strokeDasharray="3 3" />
    </g>
    <Endpoint x={sx} y={sy} direction={left} row={shelter} label="대피소" color="#215f45" picking={picking} onClick={onShelter}/>
    <Endpoint x={wx} y={wy} direction={-left} row={water.row} label="급수" color="#1b658d" picking={picking} onClick={onWater}/>
    <g transform={'translate(' + (sx + wx) / 2 + ',' + ((sy + wy) / 2 - 20) + ')'} pointerEvents="none" aria-hidden="true">
      <rect x="-31" y="-8" width="62" height="16" rx="5" fill="white" stroke="#819a9c" strokeWidth=".8"/>
      <text className="water-distance">{distance}</text>
    </g>
  </g>;
}

function Endpoint({ x, y, direction, row, label, color, picking, onClick }: {
  x: number; y: number; direction: number; row: Row; label: string; color: string; picking: boolean; onClick: () => void;
}) {
  const offset = 28 * direction;
  return <g className="water-endpoint" transform={'translate(' + x + ',' + y + ')'} role="button"
    aria-label={(row[2] === 'water' ? '연결 급수시설 ' : '선택한 대피소 ') + row[1]} tabIndex={picking ? -1 : 0}
    onClick={e => { if (!picking) { e.stopPropagation(); onClick(); } }}
    onKeyDown={e => { if (!picking && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onClick(); } }}>
    <title>{row[1]}</title>
    <path d={'M0 0H' + offset} stroke={color} strokeWidth="1.5" />
    <circle r="3.6" fill={color} stroke="white" strokeWidth="1.5" />
    <rect x={offset - 21} y="-14" width="42" height="28" fill="transparent" />
    <rect className="endpoint-tag" x={offset - 19} y="-9" width="38" height="18" rx="5" fill={color} stroke="white" strokeWidth="1.3"/>
    <text x={offset}>{label}</text>
  </g>;
}
