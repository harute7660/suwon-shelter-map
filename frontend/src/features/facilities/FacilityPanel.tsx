import { DataState } from '../../shared/DataState';
import type { Facility, Resource, Shelter } from '../../shared/types';
import { selectNearbyFacilities } from './selectNearbyFacilities';

export function FacilityPanel({ facilities, shelters }: { facilities: Resource<Facility>; shelters: Shelter[] }) {
  return <section className="feature-panel" aria-label="주변 시설 비교">
    <div className="eyebrow">03 · 주변 시설</div><h2>대피소 가까이에 무엇이 있을까?</h2>
    <p className="description">각 대피소 주변의 급수시설과<br />응급의료기관을 직선거리로 비교합니다.</p>
    <DataState resource={facilities} />
    {facilities.data?.meta.status === 'ready' && shelters.map(shelter => <div key={shelter.id}>
      <h3>{shelter.name}</h3>
      {selectNearbyFacilities(shelter.location, facilities.data!.items).map(item => <article className="result-row" key={item.id}>
        <div><strong>{item.name}</strong><small>{item.kind === 'water' ? '급수시설' : '응급의료기관'} · 직선 {Math.round(item.straightDistanceM)} m</small></div>
      </article>)}
    </div>)}
    {!shelters.length && facilities.data?.meta.status === 'ready' && <p className="data-state">대피소 데이터가 연결되면 시설을 비교할 수 있어요.</p>}
    <p className="footnote">등록된 위치 기준입니다. 현재 개방 여부나 이용 가능 여부는 별도 확인이 필요합니다.</p>
  </section>;
}
