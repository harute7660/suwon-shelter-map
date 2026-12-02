import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BAG_EXTRAS, BAG_GROUPS, BAG_ITEMS, BAG_PLANNING, BAG_PROFILES, type BagItem, type BagProfileId } from './evacuationBag';
import { SourceLinks } from './SourceLinks';
import { BAG_PRODUCTS } from './bagProducts';
import './bagChecklist.css';

const profiles: BagProfileId[] = ['compact', 'full'];
const profileKey = 'shelter-map.bag-profile.v1';
const inventory = {
  compact: BAG_ITEMS.filter(item => item.compact),
  full: BAG_ITEMS,
};

function ProductLink({ item, online, detail = false }: { item: BagItem; online: boolean; detail?: boolean }) {
  const product = BAG_PRODUCTS[item.id];
  if (!product) return null;
  if (!online) return <span className="kit-shop is-offline">오프라인 · 상품 링크</span>;
  return <a className="kit-shop" href={`https://www.coupang.com/vp/products/${product.productId}`}
    target="_blank" rel="noopener noreferrer" aria-label={`${item.name} · 쿠팡에서 ${product.label} 보기 (새 창)`}>
    {detail ? `쿠팡에서 ${product.label} 보기` : `쿠팡 · ${product.label}`} <span aria-hidden="true">↗</span>
  </a>;
}

function BagDetail({ item, checked, online, onToggle, onBack }: {
  item: BagItem; checked: boolean; online: boolean; onToggle: (id: string) => void; onBack: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [imageFailed, setImageFailed] = useState(false);
  useLayoutEffect(() => {
    heading.current?.closest('.prep-scroll')?.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, []);
  return <>
    <button type="button" className="prep-back" onClick={onBack}>← 준비물 목록</button>
    <article className="kit-detail">
      <header className="kit-detail-head">
        {imageFailed ? <span className="kit-image-fallback">{item.scene}</span> :
          <img src={`/images/emergency/detail/${item.id}.webp`} width="480" height="320"
            alt={item.scene} decoding="async" onError={() => setImageFailed(true)} />}
        <div><span className="prep-eyebrow">{item.group}</span>
          <h3 ref={heading} tabIndex={-1}>{item.name}</h3><p>{item.pack}</p>
        </div>
      </header>
      <div className="kit-detail-body">
        <h4>준비와 사용</h4>
        <ol className="prep-steps compact">{item.steps.map(step => <li key={step}>{step}</li>)}</ol>
        <p className="prep-caution"><strong>주의할 점</strong>{item.caution}</p>
        <div className="prep-task"><span>가방에 넣기 전 확인</span><strong>{item.task}</strong></div>
        <label className={`prep-card-check ${checked ? 'is-checked' : ''}`}><input type="checkbox" checked={checked} onChange={() => onToggle(item.id)} />{checked ? '이 준비물을 확인했어요' : '준비한 뒤 체크하기'}</label>
        <ProductLink item={item} online={online} detail />
        <SourceLinks ids={item.sources} />
        <small className="kit-art-credit">장비 픽셀툰 · AI 생성</small>
      </div>
    </article>
  </>;
}

export function BagChecklist({ checked, onToggle }: { checked: string[]; onToggle: (id: string) => void }) {
  const [profileId, setProfile] = useState<BagProfileId>(() => {
    try { return localStorage.getItem(profileKey) === 'full' ? 'full' : 'compact'; }
    catch { return 'compact'; }
  });
  const [pendingOnly, setPendingOnly] = useState(false);
  const [item, setItem] = useState<BagItem | null>(null);
  const [online, setOnline] = useState(navigator.onLine);
  const list = useRef<HTMLDivElement>(null);
  const lastRow = useRef<string | null>(null);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); };
  }, []);
  useLayoutEffect(() => {
    if (item || !lastRow.current) return;
    const previous = list.current?.querySelector<HTMLButtonElement>(`[data-item="${lastRow.current}"]`);
    (previous ?? list.current?.querySelector<HTMLButtonElement>('.prep-filter button'))?.focus();
    lastRow.current = null;
  }, [item]);

  if (item) return <BagDetail item={item} checked={checked.includes(item.id)} online={online} onToggle={onToggle} onBack={() => setItem(null)} />;
  const profile = BAG_PROFILES[profileId];
  const items = inventory[profileId];
  const packed = items.filter(entry => checked.includes(entry.id)).length;
  const remaining = items.length - packed;
  const visible = pendingOnly ? items.filter(entry => !checked.includes(entry.id)) : items;

  function switchProfile(id: BagProfileId) {
    setProfile(id);
    try { localStorage.setItem(profileKey, id); } catch { /* The selection still works for this visit. */ }
  }
  return <div className="kit-checklist" ref={list}>
    <div className="kit-profiles" role="group" aria-label="가방 구성 선택">
      {profiles.map(id => <button key={id} type="button" aria-pressed={id === profileId} onClick={() => switchProfile(id)}>
        <span>{BAG_PROFILES[id].name}</span><strong>{BAG_PROFILES[id].capacity}</strong>
      </button>)}
    </div>
    <p className="kit-purpose">{profile.purpose}</p>
    <details key={profileId} className="kit-packing"><summary>무게·수납 예시와 가방 고르는 법</summary>
      <p>{profile.load}</p><ol>{profile.packing.map(step => <li key={step}>{step}</li>)}</ol><p>{profile.fit}</p>
      <SourceLinks ids={profile.sources} />
    </details>
    <details className="kit-packing kit-options">
      <summary>상황별 추가 준비물 · {BAG_EXTRAS.filter(extra => checked.includes(extra.id)).length}개 체크</summary>
      <p>함께 가는 사람과 숙박 여부를 보고 필요한 것만 체크하세요. 아래 항목은 기본 가방의 준비율에서 제외됩니다.</p>
      {BAG_EXTRAS.map(extra => <label key={extra.id}>
        <input type="checkbox" checked={checked.includes(extra.id)} aria-label={extra.name + ' 준비 확인'} onChange={() => onToggle(extra.id)} />
        <span><strong>{extra.name}</strong><small>{extra.tip}</small></span>
      </label>)}
      <SourceLinks ids={['sensorBag', 'lt72Kit', 'ltHealthKit']} />
    </details>
    <div className="kit-progress"><h3>준비물 체크리스트</h3>
      <span aria-live="polite">{packed} / {items.length}개 준비</span>
      <progress value={packed} max={items.length} aria-label={`${profile.name} 준비 현황`} />
    </div>
    <div className="prep-filter" aria-label="준비물 필터">
      <button type="button" aria-pressed={!pendingOnly} onClick={() => setPendingOnly(false)}>전체 {items.length}</button>
      <button type="button" aria-pressed={pendingOnly} onClick={() => setPendingOnly(true)}>남은 물품 {remaining}</button>
    </div>
    {BAG_GROUPS.map(group => {
      const entries = visible.filter(value => value.group === group);
      if (!entries.length) return null;
      return <section className="kit-group" key={group}><h3>{group}</h3><ul className="kit-grid">
        {entries.map(value => <li key={value.id} className={checked.includes(value.id) ? 'packed' : ''}>
          <label className="kit-check"><input type="checkbox" checked={checked.includes(value.id)}
            aria-label={`${value.name} 준비 확인`} onChange={() => onToggle(value.id)} /></label>
          <div className="kit-row-info">
            <button className="kit-open" type="button" data-item={value.id} onClick={() => { lastRow.current = value.id; setItem(value); }}>
              <img src={`/images/emergency/thumb/${value.id}.webp`} width="144" height="96" alt="" loading="lazy" decoding="async" />
              <span><strong>{value.name}</strong><small>{value.pack}</small></span>
            </button>
            <ProductLink item={value} online={online} />
          </div>
        </li>)}
      </ul></section>;
    })}
    {!visible.length && <div className="prep-empty"><strong>이 가방의 준비물을 모두 확인했어요.</strong><p>물과 약의 교체 날짜, 전지 상태도 확인하세요.</p><button onClick={() => setPendingOnly(false)}>전체 목록 보기</button></div>}
    <details className="kit-packing kit-extras"><summary>가족별 준비와 정기 점검</summary>
      <dl>{BAG_PLANNING.map(tip => <div key={tip.title}><dt>{tip.title}</dt><dd>{tip.text}</dd></div>)}</dl>
      <SourceLinks ids={[...new Set(BAG_PLANNING.flatMap(tip => tip.sources))]} />
    </details>
  </div>;
}
