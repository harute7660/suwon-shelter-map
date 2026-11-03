import { useEffect, useMemo, useState } from 'react';
import type { Map as MapLibreMap } from 'maplibre-gl';
import type { Shelter } from '../shared/types';
import { toLngLat } from '../shared/geo';
import { groupSheltersByRegion, layoutRegionLabels, REGION_DETAIL_ZOOM, type RegionAnchor } from './shelterRegions';

export function RegionOverview({ map, shelters }: { map: MapLibreMap; shelters: Shelter[] }) {
  const regions = useMemo(() => groupSheltersByRegion(shelters), [shelters]);
  const [view, setView] = useState<{ anchors: RegionAnchor[]; width: number; height: number } | null>(null);

  useEffect(() => {
    let frame = 0;
    function update() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const { clientWidth: width, clientHeight: height } = map.getContainer();
        const anchors = regions.map(region => ({ region, ...map.project(toLngLat(region.center)) }))
          .filter(p => p.x >= 0 && p.x <= width && p.y >= 0 && p.y <= height);
        setView({ anchors, width, height });
      });
    }
    update();
    map.on('move', update);
    map.on('resize', update);
    return () => { cancelAnimationFrame(frame); map.off('move', update); map.off('resize', update); };
  }, [map, regions]);

  const labels = useMemo(() => view ? layoutRegionLabels(view.anchors, view.width, view.height) : [], [view]);
  const useList = !!view && labels.length < view.anchors.length;
  const cards = useList ? view.anchors.map(anchor => ({ ...anchor, left: 0, top: 0, width: 0, height: 44 })) : labels;
  return <div className={`region-overview${useList ? ' region-list' : ''}`} role="group" aria-label="시·도별 등록 대피소">
    {!useList && <svg className="region-connectors" aria-hidden="true">
      {labels.map(label => <g key={label.region.name}>
        <line x1={label.x} y1={label.y} x2={label.left + label.width / 2} y2={label.top + label.height / 2} />
        <circle cx={label.x} cy={label.y} r="3" />
      </g>)}
    </svg>}
    {cards.map(label => <button key={label.region.name} className="region-card"
      style={useList ? undefined : { left: label.left, top: label.top, width: label.width, height: label.height }}
      aria-label={`${label.region.name} 대피소 ${label.region.count.toLocaleString('ko-KR')}곳, 지역 확대`}
      onClick={() => map.flyTo({ center: toLngLat(label.region.center), zoom: REGION_DETAIL_ZOOM + .5, duration: 700 })}>
      <span className="region-name">{label.region.name}</span>
      <span className="region-count">{label.region.count.toLocaleString('ko-KR')}<small>곳</small></span>
    </button>)}
  </div>;
}
