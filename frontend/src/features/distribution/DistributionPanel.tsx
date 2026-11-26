import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { FacilityIcon } from '../facilities/CategoryFilters';
import { UiIcon } from '../../shared/UiIcon';
import { CATEGORY_OPTIONS, formatRegionValue, regionValue, sortedRegions, waterAccessSummary } from './distribution';
import type { DistributionModel } from './useDistribution';
import type { RegionCategory, RegionFeature } from './types';
import { createRegionColorScale, regionPalette } from './palette';
import './distribution.css';

export function DistributionPanel({ model, onExplore, night = false }: { model: DistributionModel; onExplore: (feature: RegionFeature) => void; night?: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const [visibleShelters, setVisibleShelters] = useState(10);
  const results = useRef<HTMLDivElement>(null);
  const option = CATEGORY_OPTIONS.find(item => item.id === model.category)!;
  const waterAccess = model.metric === 'water_access';
  const inspectedRegion = waterAccess ? model.selected ?? model.parent : model.selected;
  const palette = regionPalette(night);
  const rows = useMemo(() => sortedRegions(model.collection.features, model.category, model.metric), [model.collection, model.category, model.metric]);
  const colors = createRegionColorScale(rows.map(feature => regionValue(feature, model.category, model.metric)), night, model.metric);
  const maximum = colors.maximum ?? 0;
  const total = model.collection.features.reduce((sum, feature) => sum + (feature.properties.counts[model.category] ?? 0), 0);
  const waterTotals = model.collection.features.reduce((sum, feature) => ({
    nearby: sum.nearby + (feature.properties.water_access?.nearby_shelters ?? 0),
    total: sum.total + (feature.properties.water_access?.total_shelters ?? 0),
  }), { nearby: 0, total: 0 });
  const completeWaterStats = model.collection.features.every(feature => feature.properties.water_access !== undefined);
  useEffect(() => {
    if (model.selected || model.error || (waterAccess && model.parent)) setExpanded(true);
    setVisibleShelters(10);
    if (results.current) results.current.scrollTop = 0;
  }, [model.parent?.properties.code, model.selected?.properties.code, model.error, waterAccess]);
  useEffect(() => {
    if (model.selectedWaterShelterId && window.innerWidth < 960) setExpanded(false);
  }, [model.selectedWaterShelterId]);
  return <aside className="distribution-panel" aria-label="지역별 시설 분포" style={{
    '--distribution-color': palette.accent, '--distribution-low': colors.start,
    '--distribution-high': colors.end, '--distribution-empty': palette.empty,
    '--distribution-gradient': colors.gradient,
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
        <label><span>비교할 시설</span><select aria-label="분포를 비교할 시설" value={model.category} disabled={waterAccess} onChange={event => model.setCategory(event.target.value as RegionCategory)}>
          {CATEGORY_OPTIONS.map(category => <option value={category.id} key={category.id}>{category.label}</option>)}
        </select></label>
      </div>
      {!model.parent && <div className="distribution-search"><UiIcon name="search" /><input type="text" aria-label="시·군·구 이름 검색" placeholder="예: 수원, 장안구" value={model.query}
        onChange={event => model.setQuery(event.target.value)} onKeyDown={event => { if (event.key === 'Escape') { model.setQuery(''); event.preventDefault(); } }} maxLength={60} />
        {model.query && <button type="button" aria-label="지역 검색어 지우기" onClick={() => model.setQuery('')}><UiIcon name="close" /></button>}</div>}
      <div className="distribution-view-controls">
        <div className="distribution-metrics" role="group" aria-label="시설 분포 비교 기준">
          <button type="button" aria-pressed={model.metric === 'count'} onClick={() => model.setMetric('count')}>시설 수</button>
          <button type="button" aria-pressed={waterAccess} onClick={() => model.setMetric('water_access')}>급수시설 가까운 대피소</button>
        </div>
        <button className="distribution-3d" type="button" aria-pressed={model.threeD} disabled={model.waterDetail}
          title={model.waterDetail ? '대피소 위치는 평면 지도에서 확인합니다.' : '지역별 분포 입체 보기'} onClick={() => model.setThreeD(value => !value)}>3D</button>
      </div>
      <div className="distribution-legend" aria-label={waterAccess ? '급수시설 500m 이내 대피소 비율 범례' : `${option.label} 등록 개수 범례`}>
        <span>{waterAccess ? '급수시설이 직선 500m 안에 있는 대피소 비율' : `${option.label} 시설 수`}{night ? ' · 야간 색상' : ''}</span><div className="distribution-scale" /><b>{formatRegionValue(colors.minimum, model.metric)}</b><b>{formatRegionValue(colors.maximum, model.metric)}</b>
        {colors.hasNeutral && <small className="distribution-neutral"><i aria-hidden="true" />{waterAccess ? '대피소 없음·집계 없음' : '0곳·집계 없음'}</small>}
      </div>
      <p className="distribution-scale-note">파랑은 낮음 · 금색은 높음. {waterAccess ? '색은 0–100% 고정 기준. 지역을 누르면 해당 대피소만 표시합니다.' : '색은 현재 비교 지역의 최소·최대 기준.'}{model.threeD && <><br />높이 3배 강조 · {waterAccess ? '0–100% 비율에 비례' : '실제 시설 수에 비례'}</>}</p>
    </div>
    <div ref={results} className={`distribution-results${expanded ? ' is-expanded' : ''}`}>
      <button className="distribution-results-toggle" type="button" onClick={() => setExpanded(value => !value)} aria-expanded={expanded} aria-controls="distribution-results-body">
        <strong>{inspectedRegion?.properties.name ?? `${model.parent ? '읍·면·동' : '시·군·구'} ${rows.length}곳`}</strong>
        <span>{model.loading ? '불러오는 중' : expanded ? '목록 접기 ⌄' : '목록 보기 ⌃'}</span>
      </button>
      <div className="distribution-results-body" id="distribution-results-body">
        {model.loading && <p className="distribution-message" role="status">지역 경계와 시설 집계를 불러오는 중…</p>}
        {model.error && <div className="distribution-message" role="alert"><p>{model.error}</p><button type="button" onClick={model.retry}>다시 시도</button></div>}
        {inspectedRegion && !model.loading && <section className="distribution-selected" aria-label={`${inspectedRegion.properties.name} 시설 정보`}>
          <div className="distribution-selected-heading"><div><span>{waterAccess ? '급수시설 가까운 대피소' : model.parent?.properties.name}</span><h2>{inspectedRegion.properties.name}</h2></div><strong>{waterAccess && inspectedRegion.properties.water_access?.total_shelters === 0 ? '—' : formatRegionValue(regionValue(inspectedRegion, model.category, model.metric), model.metric)}</strong></div>
          {waterAccess ? <>
            <p>{waterAccessSummary(inspectedRegion)} · 급수시설과 직선 500m 이내</p>
            {model.selected && <button className="distribution-parent-shelters" type="button" onClick={model.clearSelected}>{model.parent?.properties.name} 전체 보기</button>}
            {model.waterLoading && <p className="distribution-water-status" role="status">조건에 맞는 대피소를 불러오는 중…</p>}
            {model.waterError && <div className="distribution-message" role="alert"><p>{model.waterError}</p><button type="button" onClick={model.retry}>다시 시도</button></div>}
            {model.waterShelters && !model.waterError && <>
              {model.waterShelters.features.length === 0 ? <p className="distribution-water-status">이 지역에는 조건에 맞는 등록 대피소가 없습니다.</p>
                : <ul className="distribution-water-shelters" aria-label="급수시설 500m 이내 대피소 목록">{model.waterShelters.features.slice(0, visibleShelters).map(feature => <li key={feature.properties.id}>
                  <button type="button" aria-pressed={model.selectedWaterShelterId === feature.properties.id} onClick={() => { if (window.innerWidth < 960) setExpanded(false); model.onSelectWaterShelter(feature.properties.id); }}>
                    <strong>{feature.properties.name}</strong><span>{feature.properties.address}</span>
                    <small>급수시설 · {feature.properties.nearest_water_name} · 직선 {Math.round(feature.properties.water_distance_m)}m</small>
                  </button></li>)}</ul>}
              {model.waterShelters.features.length > visibleShelters && <button className="distribution-parent-shelters" type="button" onClick={() => setVisibleShelters(count => count + 10)}>대피소 더 보기 ({visibleShelters}/{model.waterShelters.features.length})</button>}
            </>}
            <p className="distribution-water-status">등록시설 기준 · 현재 이용·음용 여부는 확인이 필요합니다.</p>
          </> : <>
            <p>{option.label} · 면적 {inspectedRegion.properties.area_km2.toLocaleString('ko-KR', { maximumFractionDigits: 2 })}km²</p>
            <dl>{CATEGORY_OPTIONS.map(category => <div key={category.id}><dt><FacilityIcon kind={category.id} />{category.label}</dt><dd>{formatRegionValue(inspectedRegion.properties.counts[category.id], 'count')}</dd></div>)}</dl>
            <button type="button" className="distribution-explore" onClick={() => onExplore(inspectedRegion)}>동 중심 주변 2km 보기<UiIcon name="arrow" /></button>
          </>}
        </section>}
        {!model.loading && !model.error && <>
          <div className="distribution-list-heading"><strong>{model.parent ? '읍·면·동' : '시·군·구'} {rows.length}곳</strong><span>{waterAccess ? '비율 높은 순' : '시설 수 많은 순'}</span></div>
          {rows.length === 0 ? <p className="distribution-message">표시할 지역 정보가 없습니다.</p>
            : <ol className="distribution-list">{rows.map((feature, index) => {
              const value = regionValue(feature, model.category, model.metric);
              const color = colors.color(value);
              return <li key={feature.properties.code}><button type="button" onClick={() => model.onSelect(feature.properties.code)} aria-pressed={model.selected?.properties.code === feature.properties.code}>
                <span className="distribution-rank">{index + 1}</span><i className="distribution-swatch" aria-hidden="true" style={{ backgroundColor: color }} /><span className="distribution-region-name"><strong>{feature.properties.name}</strong>{waterAccess && <small>{waterAccessSummary(feature)}</small>}<span className="distribution-bar"><i style={{ width: `${maximum && value !== null ? value / maximum * 100 : 0}%`, backgroundColor: color }} /></span></span><b>{waterAccess && feature.properties.water_access?.total_shelters === 0 ? '—' : formatRegionValue(value, model.metric)}</b><span aria-hidden="true">›</span>
              </button></li>;
            })}</ol>}
          <div className="distribution-summary">현재 비교 지역 · {waterAccess
            ? completeWaterStats ? `대피소 ${waterTotals.total.toLocaleString('ko-KR')}곳 중 ${waterTotals.nearby.toLocaleString('ko-KR')}곳` : '급수시설 주변 대피소 집계 확인 필요'
            : `${option.label} ${total.toLocaleString('ko-KR')}곳 집계`}</div>
        </>}
        <details className="distribution-sources"><summary>집계 기준·출처</summary>
          <p>경계 안에 위치한 등록시설을 집계했습니다. 수량은 안전도나 현재 개방 여부를 뜻하지 않습니다.</p>
          <p>저장소에 포함된 수집본 기준이며, 로컬 DB를 수정해도 이 집계는 자동으로 바뀌지 않습니다.</p>
          <p>경계 {model.meta?.boundary_date ?? '확인 중'} 기준 · 인구·도보 접근성은 반영하지 않습니다.</p>
          {waterAccess && <p>분모는 지역 안의 전체 대피소, 분자는 전국 등록 급수시설 중 하나라도 직선 500m 이내에 있는 대피소입니다. 구·동 경계 밖 급수시설도 포함하며, 대피소는 한 번만 셉니다. 생활용수·음용수 구분 없이 집계합니다.</p>}
          {model.meta?.boundary_source && <p><a href={model.meta.boundary_source.url} target="_blank" rel="noreferrer">{model.meta.boundary_source.provider} ↗</a><br /><a href={model.meta.boundary_source.license_url} target="_blank" rel="noreferrer">{model.meta.boundary_source.license}</a></p>}
          {model.meta?.sources.map(source => <p key={source.kind}><a href={source.source_url} target="_blank" rel="noreferrer">{source.kind === 'shelter' ? '대피소' : source.kind === 'water' ? '급수시설' : '상가정보'} ↗</a> · {source.data_date ?? source.fetched_at.slice(0, 10)} 기준</p>)}
        </details>
      </div>
    </div>
  </aside>;
}
