import { memo, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { GUIDE_GROUPS, GUIDES } from './content';
import { BagChecklist } from './BagChecklist';
import { SourceLinks } from './SourceLinks';
import { loadChecklist, saveChecklist } from './checklist';
import { SurvivalSkills } from './SurvivalSkills';
import { ConflictCase, hasConflictCase } from './conflictCase';
import './preparedness.css';

const MODE_TITLES = { guide: '상황별 행동요령', bag: '비상가방 체크리스트', skills: '생존 수칙' } as const;
type Mode = keyof typeof MODE_TITLES;
function ToolIcon({ mode = 'guide' }: { mode?: Mode }) {
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {mode === 'bag' && <><path d="M9 6V5a3 3 0 0 1 6 0v1M4 11a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z" /><rect x="7.5" y="13" width="9" height="5" rx="1" /><path d="M9 10h6" /></>}
    {mode === 'guide' && <><path d="M3 4h6a3 3 0 0 1 3 3 3 3 0 0 1 3-3h6v16h-6a3 3 0 0 0-3 1 3 3 0 0 0-3-1H3ZM12 7v14" /><path d="M6 8h3m6 0h3M6 12h3m6 0h3" /></>}
    {mode === 'skills' && <><circle cx="12" cy="12" r="9" /><path d="m16 8-2.5 5.5L8 16l2.5-5.5Z" /></>}
  </svg>;
}
const categoryIcons = {
  '공격·긴급 구조': <><path d="m12 3 8 3v5c0 5-3.5 8-8 10-4.5-2-8-5-8-10V6Z" /><path d="M12 8v6m-3-3h6" /></>,
  '피란·돌봄': <><circle cx="9" cy="8" r="3" /><path d="M3 20v-2a6 6 0 0 1 12 0v2m1-15a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5" /></>,
  '장기 생활·귀가': <><path d="m2 11 10-8 10 8M5 10v11h14V10m-10 11v-7h6v7" /></>,
};
export const EmergencyTools = memo(function EmergencyTools() {
  const [mode, setMode] = useState<Mode | null>(null);
  const [bag, setBag] = useState(loadChecklist);
  function toggle(id: string) {
    const checked = bag.checked.includes(id) ? bag.checked.filter(value => value !== id) : [...bag.checked, id];
    const saved = saveChecklist(checked);
    setBag({ checked, unavailable: !saved });
  }
  return <>
    <button className="map-tool-button" type="button" title="상황별 행동요령" aria-label="상황별 행동요령 열기" aria-haspopup="dialog" onClick={() => setMode('guide')}><ToolIcon /><span>행동요령</span></button>
    <button className="map-tool-button" type="button" title="비상가방 체크리스트" aria-label="비상가방 체크리스트 열기" aria-haspopup="dialog" onClick={() => setMode('bag')}><ToolIcon mode="bag" /><span>비상가방</span></button>
    {mode && createPortal(<PreparednessDialog mode={mode} onMode={setMode} checked={bag.checked} unavailable={bag.unavailable} onToggle={toggle} onClose={() => setMode(null)} />, document.body)}
  </>;
});

type DialogProps = { mode: Mode; onMode: (mode: Mode) => void; checked: string[]; unavailable: boolean; onToggle: (id: string) => void; onClose: () => void };
function PreparednessDialog({ mode, onMode, checked, unavailable, onToggle, onClose }: DialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [guideId, setGuideId] = useState(GUIDES[0].id);
  const scrollArea = useRef<HTMLDivElement>(null);
  const guide = GUIDES.find(value => value.id === guideId)!;
  const currentGroup = GUIDE_GROUPS.find(group => group.category === guide.category)!;
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const element = dialog.current;
    element?.showModal();
    return () => { element?.close(); if (opener?.isConnected) opener.focus({ preventScroll: true }); };
  }, []);
  useEffect(() => {
    scrollArea.current?.scrollTo({ top: 0 });
  }, [mode]);

  return <dialog className="prep-dialog" ref={dialog} aria-labelledby={titleId} onCancel={event => { event.preventDefault(); onClose(); }}>
    <header className="prep-header"><h2 id={titleId}>{MODE_TITLES[mode]}</h2><button className="prep-close" type="button" aria-label="비상 준비 창 닫기" onClick={onClose}>×</button></header>
    <nav className="prep-switch" aria-label="비상 준비 메뉴">
      <button aria-pressed={mode === 'guide'} onClick={() => onMode('guide')}><ToolIcon />행동요령</button>
      <button aria-pressed={mode === 'bag'} onClick={() => onMode('bag')}><ToolIcon mode="bag" />비상가방</button>
      <button aria-pressed={mode === 'skills'} onClick={() => onMode('skills')}><ToolIcon mode="skills" />생존 수칙</button>
    </nav>
    <div className={mode === 'guide' ? 'prep-scroll prep-scroll-guide' : 'prep-scroll'} ref={scrollArea}>
      {mode === 'guide' ? <>
        <nav className="prep-categories" aria-label="행동요령 분류">
          {GUIDE_GROUPS.map(group => <button key={group.category} data-category={group.category}
            aria-pressed={group === currentGroup} onClick={() => { if (group !== currentGroup) setGuideId(group.entries[0].id); }}>
            <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{categoryIcons[group.category]}</svg>
            {group.category}
          </button>)}
        </nav>
        <div className="prep-guide-layout" data-category={guide.category}>
          <nav className="prep-guide-menu" aria-label="행동요령 종류">
            {currentGroup.entries.map(entry => <button key={entry.id} aria-pressed={guideId === entry.id} onClick={() => setGuideId(entry.id)}>{entry.title}</button>)}
          </nav>
          <label className="prep-guide-picker">어떤 상황인가요?
            <select value={guideId} onChange={event => setGuideId(event.target.value)}>
              {currentGroup.entries.map(entry => <option key={entry.id} value={entry.id}>{entry.title}</option>)}
            </select>
          </label>
          <article key={guide.id} className="prep-guide-content" aria-label={guide.title}>
            <header><h3>{guide.title}</h3><p className="prep-first-action">{guide.subtitle}</p></header>
            {hasConflictCase(guide.id) && <button className="prep-case-jump" onClick={() => {
              const target = dialog.current?.querySelector<HTMLElement>('#prep-conflict-case');
              target?.focus({ preventScroll: true });
              target?.scrollIntoView({ block: 'start' });
            }}>러시아·우크라이나 전쟁 사례 보기 ↓</button>}
            <ol className="prep-steps">{guide.steps.map(step => <li key={step.title}><strong>{step.title}</strong><p>{step.text}</p></li>)}</ol>
            <p className="prep-caution"><strong>주의할 점</strong>{guide.caution}</p>
            <section className="prep-examples" aria-label="행동 예시">
              <header><h4>행동 예시</h4><small>AI 생성 삽화</small></header>
              <div className="prep-example-pair">
                {guide.examples.map(({ caption, alt, width, height }, index) => (
                  <figure key={caption}>
                    <img src={`/images/preparedness/examples/${guide.id}-${index + 1}.webp`}
                      alt={alt} loading="lazy" decoding="async" width={width} height={height} />
                    <figcaption>{caption}</figcaption>
                  </figure>
                ))}
              </div>
            </section>
            <SourceLinks ids={guide.sources} />
            <ConflictCase guideId={guide.id} />
          </article>
        </div>
      </> : mode === 'skills' ? <SurvivalSkills /> : <BagChecklist checked={checked} onToggle={onToggle} />}
    </div>
    <footer className="prep-footer"><span role="status">{mode === 'bag' ? unavailable ? '저장할 수 없는 환경입니다. 지금 창에서만 체크가 유지돼요.' : '체크 상태는 이 브라우저에 저장돼요. 브라우저 데이터 삭제 시 초기화됩니다.' : '실제 상황에서는 내 지역 재난문자와 현장 안내를 먼저 따르세요.'}</span><button onClick={onClose}>지도로 돌아가기</button></footer>
  </dialog>;
}
