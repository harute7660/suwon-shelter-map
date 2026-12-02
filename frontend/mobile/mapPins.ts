import type { Nearby } from './offline';

export const mapPinLimit = 24;

export function getMapPins(rows: Nearby[], selectedId: string | null) {
  const pins = rows.slice(0, mapPinLimit);
  const selectedIndex = selectedId === null ? -1 : rows.findIndex(item => item.row[0] === selectedId);
  if (selectedIndex >= mapPinLimit) pins.push(rows[selectedIndex]);
  return { pins, selectedIndex };
}

export function describeMapPins(total: number, map: ReturnType<typeof getMapPins>, linkedWater: Nearby | null) {
  const count = total.toLocaleString('ko-KR');
  let label = total > mapPinLimit
    ? `검색 ${count}곳 중 가까운 ${mapPinLimit}곳 표시`
    : `검색 ${count}곳 · 지도 ${map.pins.length}곳 표시`;
  if (map.selectedIndex >= mapPinLimit) label += ' + 선택한 시설 1곳';
  if (linkedWater && !map.pins.some(item => item.row[0] === linkedWater.row[0])) label += ' + 연결 급수시설 1곳';
  return label;
}
