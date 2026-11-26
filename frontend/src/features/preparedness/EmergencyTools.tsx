import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BAG_GROUPS, BAG_ITEMS, GUIDES, SOURCES, type BagItem, type SourceId } from './content';
import { loadChecklist, saveChecklist } from './checklist';
import './preparedness.css';

type Mode = 'guide' | 'bag';
function ToolIcon({ bag = false }: { bag?: boolean }) {
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {bag ? <><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M5 10a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v10H5Z" /><rect x="8" y="13" width="8" height="5" rx="1" /><path d="M9 10h6" /></> : <><path d="M3 4h6a3 3 0 0 1 3 3 3 3 0 0 1 3-3h6v16h-6a3 3 0 0 0-3 1 3 3 0 0 0-3-1H3ZM12 7v14" /><path d="M6 8h3m6 0h3M6 12h3m6 0h3" /></>}
  </svg>;
}
function SourceLinks({ ids }: { ids: SourceId[] }) {
  return <div className="prep-sources"><span>참고 안내</span>{ids.map(id => <a key={id} href={SOURCES[id].url} target="_blank" rel="noopener noreferrer">{SOURCES[id].label} ↗</a>)}</div>;
}

export function EmergencyTools() {
  const [mode, setMode] = useState<Mode | null>(null);
  const [bag, setBag] = useState(loadChecklist);
  function toggle(id: string) {
    const checked = bag.checked.includes(id) ? bag.checked.filter(value => value !== id) : [...bag.checked, id];
    const saved = saveChecklist(checked);
    setBag({ checked, unavailable: !saved });
  }
  return <>
    <div className="preparedness-tools" aria-label="비상 준비 도구">
      <button type="button" title="상황별 행동요령" aria-label="상황별 행동요령 열기" aria-haspopup="dialog" onClick={() => setMode('guide')}><ToolIcon /><span>행동요령</span></button>
      <button type="button" title="비상가방 체크리스트" aria-label="비상가방 체크리스트 열기" aria-haspopup="dialog" onClick={() => setMode('bag')}><ToolIcon bag /><span>비상가방</span></button>
    </div>
    {mode && createPortal(<PreparednessDialog mode={mode} onMode={setMode} checked={bag.checked} unavailable={bag.unavailable} onToggle={toggle} onClose={() => setMode(null)} />, document.body)}
  </>;
}

type DialogProps = { mode: Mode; onMode: (mode: Mode) => void; checked: string[]; unavailable: boolean; onToggle: (id: string) => void; onClose: () => void };
function PreparednessDialog({ mode, onMode, checked, unavailable, onToggle, onClose }: DialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [guideId, setGuideId] = useState(GUIDES[0].id);
  const [item, setItem] = useState<BagItem | null>(null);
  const [filter, setFilter] = useState<'all' | 'pending'>('all');
  const [imageFailed, setImageFailed] = useState(false);
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const lastItemButton = useRef<string | null>(null);
  const scrollArea = useRef<HTMLDivElement>(null);
  const guide = GUIDES.find(value => value.id === guideId)!;
  const remaining = BAG_ITEMS.filter(value => !checked.includes(value.id));
  const visible = filter === 'pending' ? remaining : BAG_ITEMS;

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const element = dialog.current;
    element?.showModal();
    return () => { element?.close(); if (opener?.isConnected) opener.focus({ preventScroll: true }); };
  }, []);
  useEffect(() => {
    scrollArea.current?.scrollTo({ top: 0 });
    setImageFailed(false);
    if (item) detailHeading.current?.focus({ preventScroll: true });
    else if (lastItemButton.current) {
      const button = dialog.current?.querySelector<HTMLButtonElement>(`[data-item="${lastItemButton.current}"]`);
      (button ?? dialog.current?.querySelector<HTMLButtonElement>('.prep-filter button'))?.focus();
      lastItemButton.current = null;
    }
  }, [item, mode]);
  function changeMode(next: Mode) { setItem(null); onMode(next); }
  function openItem(value: BagItem) { lastItemButton.current = value.id; setItem(value); }
  const number = item ? String(BAG_ITEMS.indexOf(item) + 1).padStart(2, '0') : '';

  return <dialog className="prep-dialog" ref={dialog} aria-labelledby={titleId} onCancel={event => { event.preventDefault(); onClose(); }}>
    <header className="prep-header"><div><span className="prep-eyebrow">평소에 준비해 두기</span><h2 id={titleId}>{mode === 'guide' ? '상황별 행동요령' : '비상가방 체크리스트'}</h2></div><button className="prep-close" type="button" aria-label="비상 준비 창 닫기" onClick={onClose}>×</button></header>
    <nav className="prep-switch" aria-label="비상 준비 메뉴"><button aria-pressed={mode === 'guide'} onClick={() => changeMode('guide')}><ToolIcon />행동요령</button><button aria-pressed={mode === 'bag'} onClick={() => changeMode('bag')}><ToolIcon bag />비상가방</button></nav>
    <div className="prep-scroll" ref={scrollArea}>
      {mode === 'guide' ? <>
        <p className="prep-intro">실제 상황에서는 재난문자와 당국·현장 요원의 지시를 먼저 따르세요.</p>
        <div className="prep-guide-layout"><nav className="prep-guide-menu" aria-label="행동요령 종류">{GUIDES.map((entry, index) => <button key={entry.id} aria-pressed={guideId === entry.id} onClick={() => setGuideId(entry.id)}><span>{String(index + 1).padStart(2, '0')}</span>{entry.title}</button>)}</nav>
          <article className="prep-guide-content"><p className="prep-eyebrow">{guide.subtitle}</p><h3>{guide.title}</h3><ol className="prep-steps">{guide.steps.map(step => <li key={step.title}><strong>{step.title}</strong><p>{step.text}</p></li>)}</ol><p className="prep-caution">{guide.caution}</p><SourceLinks ids={guide.sources} /></article>
        </div>
      </> : item ? <>
        <button className="prep-back" onClick={() => setItem(null)}>← 준비물 목록</button>
        <article className="prep-item-card">
          <div className="prep-scene">{!imageFailed ? <img src={`/images/emergency/${item.id}.jpg`} alt={item.scene} width="1536" height="1024" onError={() => setImageFailed(true)} /> : <div className="prep-image-error">그림을 불러오지 못했어요. 아래 사용법을 확인해 주세요.</div>}<span>장비 도감 · {number}</span><small>사용 장면 예시 · AI 생성</small></div>
          <div className="prep-item-copy"><span className="prep-eyebrow">{item.group}</span><h3 ref={detailHeading} tabIndex={-1}>{item.name}</h3><p className="prep-pack">{item.pack}</p><h4>이렇게 사용해요</h4><ol className="prep-steps compact">{item.steps.map(step => <li key={step}>{step}</li>)}</ol><div className="prep-task"><span>직접 해보기</span><strong>{item.task}</strong></div><p className="prep-caution">{item.caution}</p><label className={`prep-card-check ${checked.includes(item.id) ? 'is-checked' : ''}`}><input type="checkbox" checked={checked.includes(item.id)} onChange={() => onToggle(item.id)} />{checked.includes(item.id) ? '이 준비물을 확인했어요' : '준비한 뒤 체크하기'}</label><SourceLinks ids={item.sources} /></div>
        </article>
      </> : <>
        <div className="prep-progress"><div><span className="prep-eyebrow">가방 준비하기</span><strong>{checked.length}<small> / {BAG_ITEMS.length}개 확인</small></strong></div><span>{remaining.length ? `${remaining.length}개 남았어요` : '목록 확인 완료'}</span><progress value={checked.length} max={BAG_ITEMS.length} aria-label="준비물 확인 개수" /></div>
        <p className="prep-intro">체크박스는 준비 여부, <strong>물품 이름은 사용법 카드</strong>예요. 내 몸 상태와 가족에게 맞게 준비하세요.</p>
        <div className="prep-filter" aria-label="준비물 필터"><button aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>전체 {BAG_ITEMS.length}</button><button aria-pressed={filter === 'pending'} onClick={() => setFilter('pending')}>남은 물품 {remaining.length}</button></div>
        {visible.length ? BAG_GROUPS.map(group => {
          const items = visible.filter(value => value.group === group);
          return items.length ? <section className="prep-bag-group" key={group}><h3>{group}</h3><ul className="prep-bag-grid">{items.map(value => <li key={value.id} className={checked.includes(value.id) ? 'is-checked' : ''}>
            <label className="prep-row-check"><input type="checkbox" checked={checked.includes(value.id)} aria-label={`${value.name} 준비 확인`} onChange={() => onToggle(value.id)} /></label>
            <button data-item={value.id} className="prep-item-open" onClick={() => openItem(value)}><span className="prep-item-number">{String(BAG_ITEMS.indexOf(value) + 1).padStart(2, '0')}</span><span><strong>{value.name}</strong><small>{value.pack}</small></span><span aria-hidden="true">›</span></button>
          </li>)}</ul></section> : null;
        }) : <div className="prep-empty"><strong>남은 준비물이 없어요.</strong><p>소비기한과 충전 상태는 주기적으로 다시 확인하세요.</p><button onClick={() => setFilter('all')}>전체 목록 보기</button></div>}
        <p className="prep-footnote">집에 비축할 물자는 별도예요. 가방은 직접 들어 보고 무게를 조절하세요. 이 목록의 완료가 모든 상황에 대한 대비를 뜻하지는 않습니다.</p>
      </>}
    </div>
    <footer className="prep-footer"><span role="status">{mode === 'bag' ? unavailable ? '저장할 수 없는 환경입니다. 지금 창에서만 체크가 유지돼요.' : '체크 상태는 이 브라우저에 저장돼요. 브라우저 데이터 삭제 시 초기화됩니다.' : '공식 안내를 바탕으로 요약 · 2026. 11. 26. 확인'}</span><button onClick={onClose}>지도로 돌아가기</button></footer>
  </dialog>;
}
