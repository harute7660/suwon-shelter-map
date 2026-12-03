import { asset, campus, KINDS } from './offline';
import type { Center, Coordinates, Row } from './offline';

export type PlaceHit = Center & { id: string; kind: string; address: string };
const limit = 24;
const normalize = (value: string) => value.normalize('NFKC').toLowerCase().replace(/\s+/gu, '');

export function searchTerms(query: string) {
  return query.trim().split(/\s+/u).filter(Boolean).map(normalize);
}

function characterPairs(term: string) {
  const chars = Array.from(term);
  return chars.slice(1).map((last, i) => chars[i] + last);
}

function bucket(pair: string) {
  const [a, b] = Array.from(pair);
  return (a.codePointAt(0)! * 31 + b.codePointAt(0)!) % 64;
}

export async function matchingPlaces(query: string, origin: Coordinates, signal: AbortSignal): Promise<PlaceHit[]> {
  const terms = searchTerms(query);
  const pairs = [...new Set(terms.flatMap(characterPairs))];
  if (!pairs.length) return [];
  const campusHit: PlaceHit = { ...campus, id: 'campus-suwon', name: '경기대학교 수원캠퍼스', kind: '대학교', address: '경기도 수원시' };
  const campusNames = ['경기대학교수원캠퍼스', '경기대수원캠퍼스', '경기도수원시'];
  const matches: PlaceHit[] = terms.every(t => campusNames.some(name => name.includes(t)))
    && terms.some(t => ['경기대', '캠퍼스'].some(word => t.includes(word))) ? [campusHit] : [];
  const [files, dictionaries] = await Promise.all([
    asset<string[]>('search/files.json'),
    Promise.all([...new Set(pairs.map(bucket))].map(async id =>
      [id, await asset<Record<string, number[]>>(`search/${id}.json`)] as const)),
  ]);
  const byBucket = new Map(dictionaries);
  const lists = pairs.map(pair => byBucket.get(bucket(pair))?.[pair] ?? []).sort((a, b) => a.length - b.length);
  const rest = lists.slice(1).map(list => new Set(list));
  const candidates = lists[0].filter(id => rest.every(list => list.has(id))).map(id => files[id]);
  function cellDistance(path: string) {
    const [x, y] = path.slice('cells/'.length).split('-')[0].split('_').map(Number);
    return ((x + 0.5 - origin[0] * 8) * Math.cos(origin[1] * Math.PI / 180)) ** 2 + (y + 0.5 - origin[1] * 8) ** 2;
  }
  // For common terms, show matches from the closest cells first. This bound
  // applies to autocomplete only; the selected location's radius query is independent.
  candidates.sort((a, b) => cellDistance(a) - cellDistance(b));
  for (let i = 0; i < candidates.length && matches.length < limit; i += 4) {
    signal.throwIfAborted();
    const chunks = await Promise.all(candidates.slice(i, i + 4).map(file => asset<Row[]>(file)));
    for (const rows of chunks) for (const [id, name, kind, lon, lat, address] of rows) {
      const fields = [normalize(name), normalize(address)];
      if (terms.every(t => fields.some(text => text.includes(t)))) {
        matches.push({ id: kind + ':' + id, name, point: [lon, lat], kind: KINDS[kind][0], address });
        if (matches.length === limit) return matches;
      }
    }
  }
  return matches;
}
