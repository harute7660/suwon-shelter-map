import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { FacilityIcon } from '../facilities/CategoryFilters';
import { UiIcon } from '../../shared/UiIcon';
import { CATEGORY_OPTIONS, formatRegionValue, regionValue, sortedRegions } from './distribution';
import type { DistributionModel } from './useDistribution';
import type { RegionCategory, RegionFeature } from './types';
import { createRegionColorScale, regionPalette } from './palette';
import './distribution.css';

export function DistributionPanel({ model, onExplore, night = false }: { model: DistributionModel; onExplore: (feature: RegionFeature) => void; night?: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const results = useRef<HTMLDivElement>(null);
  const option = CATEGORY_OPTIONS.find(item => item.id === model.category)!;
  const palette = regionPalette(night);
  const rows = useMemo(() => sortedRegions(model.collection.features, model.category, model.metric), [model.collection, model.category, model.metric]);
  const colors = createRegionColorScale(rows.map(feature => regionValue(feature, model.category, model.metric)), night);
  const maximum = colors.maximum ?? 0;
  const total = model.collection.features.reduce((sum, feature) => sum + (feature.properties.counts[model.category] ?? 0), 0);
  useEffect(() => {
    if (model.selected || model.error) setExpanded(true);
    if (results.current) results.current.scrollTop = 0;
  }, [model.parent?.properties.code, model.selected?.properties.code, model.error]);
  return <aside className="distribution-panel" aria-label="지역별 시설 분포" style={{
    '--distribution-color': palette.accent, '--distribution-low': colors.start,
    '--distribution-high': colors.end, '--distribution-empty': palette.empty,
  } as CSSProperties}>
    <div className="distribution-controls">
      <div className="distribution-title"><h1>지역별 분포</h1><span>등록시설 기준</span></div>
      <div className="distribution-breadcrumb">
        {model.parent ? <><button type="button" onClick={model.onBack} aria-label="시·군·구별 분포로 돌아가기">‹ {model.province || '전국'}</button><span>/</span><strong>{model.parent.properties.name}</strong></>
          : <span>시·군·구를 선택하면 동별로 볼 수 있어요.</span>}
      </div>
      <div className="distribution-selects">
        <label><span>지역</span><select aria-label="분포를 볼 시·도" value={model.province} onChange={event => model.setProvince(event.target.value)} disabled={!model.index}>
          <option value="">전국</option>{model.provinces.map(province => <option key={province}>{province}</option>)}
        </select></label>
        <label><span>비교할 시설</span><select aria-label="분포를 비교할 시설" value={model.category} onChange={event => model.setCategory(event.target.value as RegionCategory)}>
          {CATEGORY_OPTIONS.map(category => <option value={category.id} key={category.id}>{category.label}</option>)}
        </select></label>
      </div>
      {!model.parent && <div className="distribution-search"><UiIcon name="search" /><input type="text" aria-label="시·군·구 이름 검색" placeholder="예: 수원, 장안구" value={model.query}
        onChange={event => model.setQuery(event.target.value)} onKeyDown={event => { if (event.key === 'Escape') { model.setQuery(''); event.preventDefault(); } }} maxLength={60} />
        {model.query && <button type="button" aria-label="지역 검색어 지우기" onClick={() => model.setQuery('')}><UiIcon name="close" /></button>}</div>}
      <div className="distribution-view-controls">
        <div className="distribution-metrics" role="group" aria-label="시설 분포 비교 기준">
          <button type="button" aria-pressed={model.metric === 'count'} onClick={() => model.setMetric('count')}>시설 수</button>
          <button type="button" aria-pressed={model.metric === 'density'} onClick={() => model.setMetric('density')}>1km²당 시설 수</button>
        </div>
        <button className="distribution-3d" type="button" aria-pressed={model.threeD} onClick={() => model.setThreeD(value => !value)}>3D</button>
      </div>
      <div className="distribution-legend" aria-label={`${option.label} ${model.metric === 'count' ? '등록 개수' : '면적당 개수'} 범례`}>
        <span>{option.label} {model.metric === 'count' ? '시설 수' : '밀도'}{night ? ' · 야간 색상' : ''}</span><div className="distribution-scale" /><b>{formatRegionValue(colors.minimum, model.metric)}</b><b>{formatRegionValue(colors.maximum, model.metric)}</b>
        {colors.hasNeutral && <small className="distribution-neutral"><i aria-hidden="true" />0곳·집계 없음</small>}
      </div>
      <p className="distribution-scale-note">{model.threeD ? '높을수록·진할수록' : '진할수록'} {model.metric === 'count' ? '시설이 많습니다.' : '밀도가 높습니다.'} 색은 현재 비교 지역의 최소·최대 기준.</p>
    </div>
    <div ref={results} className={`distribution-results${expanded ? ' is-expanded' : ''}`}>
      <button className="distribution-results-toggle" type="button" onClick={() => setExpanded(value => !value)} aria-expanded={expanded} aria-controls="distribution-results-body">
        <strong>{model.selected?.properties.name ?? `${model.parent ? '읍·면·동' : '시·군·구'} ${rows.length}곳`}</strong>
        <span>{model.loading ? '불러오는 중' : expanded ? '목록 접기 ⌄' : '목록 보기 ⌃'}</span>
      </button>
      <div className="distribution-results-body" id="distribution-results-body">
        {model.loading && <p className="distribution-message" role="status">지역 경계와 시설 집계를 불러오는 중…</p>}
        {model.error && <div className="distribution-message" role="alert"><p>{model.error}</p><button type="button" onClick={model.retry}>다시 시도</button></div>}
        {model.selected && !model.loading && <section className="distribution-selected" aria-label={`${model.selected.properties.name} 시설 정보`}>
          <div className="distribution-selected-heading"><div><span>{model.parent?.properties.name}</span><h2>{model.selected.properties.name}</h2></div><strong>{formatRegionValue(regionValue(model.selected, model.category, model.metric), model.metric)}</strong></div>
          <p>{option.label} · 면적 {model.selected.properties.area_km2.toLocaleString('ko-KR', { maximumFractionDigits: 2 })}km²</p>
          <dl>{CATEGORY_OPTIONS.map(category => <div key={category.id}><dt><FacilityIcon kind={category.id} />{category.label}</dt><dd>{formatRegionValue(model.selected!.properties.counts[category.id], 'count')}</dd></div>)}</dl>
          <button type="button" className="distribution-explore" onClick={() => onExplore(model.selected!)}>동 중심 주변 2km 보기<UiIcon name="arrow" /></button>
        </section>}
        {!model.loading && !model.error && <>
          <div className="distribution-list-heading"><strong>{model.parent ? '읍·면·동' : '시·군·구'} {rows.length}곳</strong><span>{model.metric === 'count' ? '시설 수' : '밀도'} 많은 순</span></div>
          {rows.length === 0 ? <p className="distribution-message">표시할 지역 정보가 없습니다.</p>
            : <ol className="distribution-list">{rows.map((feature, index) => {
              const value = regionValue(feature, model.category, model.metric);
              return <li key={feature.properties.code}><button type="button" onClick={() => model.onSelect(feature.properties.code)} aria-pressed={model.selected?.properties.code === feature.properties.code}>
                <span className="distribution-rank">{index + 1}</span><span className="distribution-region-name"><strong>{feature.properties.name}</strong><span className="distribution-bar"><i style={{ width: `${maximum && value !== null ? value / maximum * 100 : 0}%` }} /></span></span><b>{formatRegionValue(value, model.metric)}</b><span aria-hidden="true">›</span>
              </button></li>;
            })}</ol>}
          <div className="distribution-summary">현재 비교 지역 · {option.label} {total.toLocaleString('ko-KR')}곳 집계</div>
        </>}
        <details className="distribution-sources"><summary>집계 기준·출처</summary>
          <p>경계 안에 위치한 등록시설을 집계했습니다. 수량은 안전도나 현재 개방 여부를 뜻하지 않습니다.</p>
          <p>저장소에 포함된 수집본 기준이며, 로컬 DB를 수정해도 이 집계는 자동으로 바뀌지 않습니다.</p>
          <p>경계 {model.meta?.boundary_date ?? '확인 중'} 기준 · 인구·도보 접근성은 반영하지 않습니다.</p>
          {model.meta?.boundary_source && <p><a href={model.meta.boundary_source.url} target="_blank" rel="noreferrer">{model.meta.boundary_source.provider} ↗</a><br /><a href={model.meta.boundary_source.license_url} target="_blank" rel="noreferrer">{model.meta.boundary_source.license}</a></p>}
          {model.meta?.sources.map(source => <p key={source.kind}><a href={source.source_url} target="_blank" rel="noreferrer">{source.kind === 'shelter' ? '대피소' : source.kind === 'water' ? '급수시설' : '상가정보'} ↗</a> · {source.data_date ?? source.fetched_at.slice(0, 10)} 기준</p>)}
        </details>
      </div>
    </div>
  </aside>;
}
