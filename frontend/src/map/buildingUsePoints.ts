import { BUILDING_USES, type BuildingUseId } from './buildingUsePalette';

type Bounds = { west: number; east: number; south: number; north: number };
type UsePoint = { longitude: number; latitude: number; role: BuildingUseId };
type Index = { roles: BuildingUseId[]; cells: Set<string> };
const directory = '/data/building-use/';
const known = new Set<string>(BUILDING_USES.map(use => use.id));
let index: Index | undefined;
const buffers = new Map<string, ArrayBuffer>();

async function getIndex(signal: AbortSignal) {
  if (index) return index;
  const response = await fetch(directory + 'index.json', { signal });
  if (!response.ok) throw new Error('건물 용도 색인을 읽을 수 없습니다.');
  const data = await response.json();
  if (data.version !== 1 || !Array.isArray(data.roles) || !data.roles.every((role: string) => known.has(role)) ||
      !Array.isArray(data.cells)) throw new Error('건물 용도 색인 형식이 올바르지 않습니다.');
  index = { roles: data.roles, cells: new Set<string>(data.cells) };
  return index;
}

async function getCell(key: string, signal: AbortSignal) {
  const saved = buffers.get(key);
  if (saved) return saved;
  const response = await fetch(directory + key + '.bin', { signal });
  if (!response.ok) throw new Error('건물 용도 데이터를 읽을 수 없습니다.');
  const data = await response.arrayBuffer();
  if (data.byteLength % 5) throw new Error('건물 용도 파일이 올바르지 않습니다.');
  if (buffers.size >= 12) buffers.delete(buffers.keys().next().value!);
  buffers.set(key, data);
  return data;
}

// Records in each quarter-degree cell are sorted by (uint16 x, uint16 y, uint8 role).
export function decodeUseCell(buffer: ArrayBuffer, cellX: number, cellY: number, roles: readonly BuildingUseId[], bounds: Bounds) {
  const points: UsePoint[] = [];
  const reader = new DataView(buffer);
  const recordSize = 5;
  const count = Math.floor(reader.byteLength / recordSize);
  const longitudeAt = (index: number) =>
    (cellX + (reader.getUint16(index * recordSize, true) + .5) / 65536) / 4;
  // Lower bound includes every record sharing the viewport's western longitude.
  let low = 0, high = count;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (longitudeAt(mid) < bounds.west) low = mid + 1;
    else high = mid;
  }
  for (let index = low; index < count; index++) {
    const longitude = longitudeAt(index);
    if (longitude > bounds.east) break;
    const offset = index * recordSize;
    const latitude = (cellY + (reader.getUint16(offset + 2, true) + .5) / 65536) / 4;
    const role = roles[reader.getUint8(offset + 4)];
    if (role && latitude >= bounds.south && latitude <= bounds.north) {
      points.push({ longitude, latitude, role });
    }
  }
  return points;
}

export async function loadBuildingUsePoints(bounds: Bounds, signal: AbortSignal): Promise<UsePoint[]> {
  const { cells, roles } = await getIndex(signal);
  const batches: Promise<UsePoint[]>[] = [];
  for (let x = Math.floor(bounds.west * 4); x <= Math.floor(bounds.east * 4); x++) {
    for (let y = Math.floor(bounds.south * 4); y <= Math.floor(bounds.north * 4); y++) {
      const key = `${x}_${y}`;
      if (cells.has(key)) batches.push(getCell(key, signal).then(data => decodeUseCell(data, x, y, roles, bounds)));
    }
  }
  return (await Promise.all(batches)).flat();
}
