import { useLayoutEffect, useMemo, useRef } from 'react';
import type { CSSProperties } from 'react';
import type { Map } from 'maplibre-gl';
import type { WalkingRoute } from '../shared/types';
import { toLngLat } from '../shared/geo';
import { formatDistance } from '../features/location/location';
import { formatWalkTime, isComparedShelter, ROUTE_COLORS } from '../features/routes/routeGeometry';
import { layoutRoutePanels } from './routePanelLayout';
import './routeMetricPanels.css';

type Props = {
  map: Map; routes: WalkingRoute[]; selectedId: string | null; night: boolean; onSelect: (id: string) => void;
};

export function RouteMetricPanels({ map, routes, selectedId, night, onSelect }: Props) {
  const overlay = useRef<HTMLDivElement>(null);
  const panels = useMemo(() => routes.flatMap((route, index) => {
    if (!isComparedShelter(route) || route.path.length < 2) return [];
    return [{ id: route.shelter_id, rank: index + 1, color: ROUTE_COLORS[index % ROUTE_COLORS.length],
      endpoint: toLngLat(route.path[route.path.length - 1]), time: formatWalkTime(route.duration_s), distance: formatDistance(route.distance_m) }];
  }), [routes]);

  useLayoutEffect(() => {
    const root = overlay.current;
    if (!root || !panels.length) return;
    const cards = Array.from(root.querySelectorAll('button'));
    const stems = Array.from(root.querySelectorAll('line'));
    const stage = map.getContainer().closest('.map-stage');
    const controls = Array.from(stage?.querySelectorAll<HTMLElement>(
      '.map-tool-rail, .maplibregl-ctrl-zoom-in, .maplibregl-ctrl-zoom-out, .map-action-dock, .toolbar-filter, .facility-categories, .mobile-map-shortcuts, .nearby-panel, .drawer-handle',
    ) ?? []);
    let sizes: { width: number; height: number }[] = [];
    let obstacles: { x: number; y: number; width: number; height: number }[] = [];
    let viewport = { width: 0, height: 0 };

    function position() {
      const points = panels.map(({ endpoint }, i) => ({ ...sizes[i], ...map.project(endpoint) }));
      const positions = layoutRoutePanels(points, viewport, obstacles);
      positions.forEach((box, i) => {
        const card = cards[i], stem = stems[i];
        card.style.visibility = stem.style.visibility = box ? 'visible' : 'hidden';
        if (!box) return;
        const point = points[i];
        card.style.transform = `translate(${Math.round(box.x)}px, ${Math.round(box.y)}px)`;
        const endX = Math.max(box.x, Math.min(point.x, box.x + point.width));
        const endY = Math.max(box.y, Math.min(point.y, box.y + point.height));
        const length = Math.hypot(endX - point.x, endY - point.y);
        const trim = length ? Math.min(1, 5 / length) : 0;
        stem.setAttribute('x1', String(point.x + (endX - point.x) * trim));
        stem.setAttribute('y1', String(point.y + (endY - point.y) * trim));
        stem.setAttribute('x2', String(endX));
        stem.setAttribute('y2', String(endY));
      });
    }
    function measure() {
      const bounds = map.getContainer().getBoundingClientRect();
      viewport = { width: bounds.width, height: bounds.height };
      sizes = cards.map(card => ({ width: card.offsetWidth, height: card.offsetHeight }));
      obstacles = controls.filter(control => !control.closest('[inert]') && control.getClientRects().length > 0)
        .map(control => {
          const rect = control.getBoundingClientRect();
          return { x: rect.left - bounds.left, y: rect.top - bounds.top, width: rect.width, height: rect.height };
        });
      position();
    }
    measure();
    map.on('move', position);
    map.on('moveend', measure);
    map.on('resize', measure);
    const observer = new ResizeObserver(measure);
    for (const element of [...cards, ...controls]) observer.observe(element);
    stage?.addEventListener('transitionend', measure);
    return () => {
      observer.disconnect();
      map.off('move', position); map.off('moveend', measure); map.off('resize', measure);
      stage?.removeEventListener('transitionend', measure);
    };
  }, [map, panels]);

  if (!panels.length) return null;
  return <div ref={overlay} className="route-metric-panels" data-night={night} role="group" aria-label="지도 위 대피소 도보 경로">
    <svg aria-hidden="true"><g>{panels.map(panel => <line key={panel.id} stroke={panel.color} />)}</g></svg>
    {panels.map(panel => <button key={panel.id} type="button" className="route-metric-card"
      style={{ '--route-color': panel.color } as CSSProperties} aria-pressed={selectedId === panel.id}
      aria-label={`${panel.rank}번 대피소, 도보 ${panel.distance}, ${panel.time}`} onClick={() => onSelect(panel.id)}>
      <span className="route-metric-rank">{panel.rank}</span>
      <span className="route-metric-copy"><strong>{panel.time}</strong><small>도보 {panel.distance}</small></span>
    </button>)}
  </div>;
}
