import type { Resource } from './types';

export function DataState<T>({ resource }: { resource: Resource<T> }) {
  if (resource.loading) return <p className="data-state" role="status">데이터 상태 확인 중…</p>;
  if (resource.error) return <div className="data-state error" role="alert">시설 데이터를 불러오지 못했습니다.<br />지도는 계속 사용할 수 있어요. 서버 실행 상태를 확인해 주세요.</div>;
  if (!resource.data || resource.data.meta.status === 'not_loaded') {
    return <div className="empty-state"><span className="empty-icon" aria-hidden="true">＋</span>
      <strong>실제 데이터 연결 전</strong>
      <p>현재는 지도를 둘러볼 수 있어요.<br />데이터가 연결되면 이곳에 표시됩니다.</p>
    </div>;
  }
  return <div className="data-state"><p>수집 {resource.data.meta.fetched_at ? new Date(resource.data.meta.fetched_at).toLocaleString('ko-KR') : '시각 미상'} · {resource.data.items.length.toLocaleString('ko-KR')}건</p>
    <p>{resource.data.meta.message}</p>
    {resource.data.meta.source_url?.startsWith('https://') && <a href={resource.data.meta.source_url} target="_blank" rel="noreferrer">공공데이터 출처 보기 ↗</a>}
  </div>;
}
