import { useEffect, useRef } from 'react';

export function OfflineStartDialog({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return <dialog ref={ref} className="place-dialog offline-start-dialog" aria-labelledby="offline-start-title"
    aria-describedby="offline-start-body" onCancel={e => { e.preventDefault(); onClose(); }}>
    <h2 id="offline-start-title">오프라인 상태입니다!</h2>
    <p id="offline-start-body">저장된 지도와 장소 검색을 사용할 수 있어요. 길찾기와 외부 링크는 인터넷 연결이 필요해요.</p>
    <button type="button" autoFocus onClick={onClose}>지도 보기</button>
  </dialog>;
}
