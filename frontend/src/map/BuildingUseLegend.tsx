import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useCompactMap } from '../shared/useCompactMap';
import { BUILDING_USES } from './buildingUsePalette';
import './buildingUseLegend.css';

export function BuildingUseLegend({ night, dockHost }: { night: boolean; dockHost: HTMLElement | null }) {
  const mobile = useCompactMap();
  const [open, setOpen] = useState(false);
  const listId = useId();
  const root = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const key = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (mobile) return;
    const legend = root.current;
    const stage = legend?.closest('.map-stage');
    if (!legend || !stage) return;
    const observer = new ResizeObserver(place);
    function place() {
      if (!stage || !legend) return;
      const bounds = stage.getBoundingClientRect(), box = legend.getBoundingClientRect();
      // Reserve the credit line even before MapLibre inserts its controls on a direct 3D launch.
      let bottom = 42;
      for (const el of stage.querySelectorAll('.maplibregl-ctrl-bottom-right .maplibregl-ctrl-attrib, .map-action-dock')) {
        observer.observe(el);
        const rect = el.getBoundingClientRect();
        if (rect.height && rect.right + 8 > box.left && rect.left - 8 < box.right) {
          bottom = Math.max(bottom, bounds.bottom - rect.top + 8);
        }
      }
      legend.style.setProperty('--legend-bottom', `${bottom}px`);
    }
    place();
    observer.observe(stage);
    observer.observe(legend);
    const mapCanvas = stage.querySelector('.map-canvas');
    const lateCredits = new MutationObserver(() => {
      if (!mapCanvas?.querySelector('.maplibregl-ctrl-attrib')) return;
      place();
      lateCredits.disconnect();
    });
    if (mapCanvas && !mapCanvas.querySelector('.maplibregl-ctrl-attrib')) {
      lateCredits.observe(mapCanvas, { childList: true, subtree: true });
    }
    stage.addEventListener('transitionend', place);
    return () => { lateCredits.disconnect(); observer.disconnect(); stage.removeEventListener('transitionend', place); };
  }, [mobile]);

  useLayoutEffect(() => {
    if (!mobile || !open || !dockHost) return;
    function fitKey() {
      const anchor = toggle.current?.getBoundingClientRect(), panel = key.current;
      if (!anchor || !panel) return;
      const edge = 8;
      const panelWidth = panel.offsetWidth;
      const alignedLeft = anchor.right - panelWidth;
      const left = Math.max(edge, Math.min(alignedLeft, document.documentElement.clientWidth - edge - panelWidth));
      panel.style.setProperty('--key-shift', `${left - alignedLeft}px`);
    }
    fitKey();
    window.addEventListener('resize', fitKey);
    return () => window.removeEventListener('resize', fitKey);
  }, [mobile, dockHost, open]);

  useEffect(() => {
    if (!mobile || !open || !dockHost) return;
    function dismiss(event: PointerEvent | FocusEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener('pointerdown', dismiss, true);
    document.addEventListener('focusin', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss, true);
      document.removeEventListener('focusin', dismiss);
    };
  }, [mobile, dockHost, open]);

  const legend = <aside className="building-use-legend" ref={root} data-night={night} aria-label="건물 용도 범례"
    onKeyDown={event => {
      if (open && event.key === 'Escape') {
        event.stopPropagation(); setOpen(false); toggle.current?.focus();
      }
    }}>
    <button type="button" className="building-use-toggle" ref={toggle} aria-expanded={open}
      aria-controls={listId} onClick={() => {
        if (mobile && !open) {
          const sunlight = dockHost?.querySelector<HTMLDetailsElement>('details.sunlight-status[open]');
          if (sunlight) sunlight.open = false;
        }
        setOpen(value => !value);
      }}>
      <span className="building-use-samples" aria-hidden="true">
        {BUILDING_USES.slice(0, 3).map(use => <i key={use.id} style={{ backgroundColor: night ? use.night : use.day }} />)}
      </span>
      건물 색상
      <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
        <path d="m2.5 7.5 3.5-3.5 3.5 3.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
    <div className="building-use-key" ref={key} hidden={!open} id={listId}>
      <dl>{BUILDING_USES.map(use => <div key={use.id}>
        <dt><i aria-hidden="true" style={{ backgroundColor: night ? use.night : use.day }} />{use.label}</dt>
        <dd>{mobile && use.id === 'unknown' ? '용도 자료 부족' : use.examples}</dd>
      </div>)}</dl>
      <p>{mobile ? '일부 건물은 부지 용도로 추정합니다.' : '건물 정보가 부족한 곳은 토지 용도를 참고합니다.'}</p>
    </div>
  </aside>;
  if (!mobile) return legend;
  return dockHost ? createPortal(legend, dockHost) : null;
}
