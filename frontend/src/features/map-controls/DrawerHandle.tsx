import { useRef } from 'react';

export function DrawerHandle({ open, onChange }: { open: boolean; onChange: (open: boolean) => void }) {
  const startX = useRef<number | null>(null);
  const dragged = useRef(false);
  const label = open ? '주변 시설 패널 접기' : '주변 시설 패널 펼치기';
  return <button type="button" className="drawer-handle" aria-controls="nearby-drawer"
    aria-expanded={open} aria-label={label} title={label}
    onClick={event => { if (event.detail === 0 || !dragged.current) onChange(!open); }}
    onPointerDown={event => {
      if (!event.isPrimary || event.button !== 0) return;
      dragged.current = false;
      startX.current = event.clientX;
      event.currentTarget.setPointerCapture(event.pointerId);
    }}
    onPointerUp={event => {
      if (!event.isPrimary || startX.current === null) return;
      const delta = event.clientX - startX.current;
      startX.current = null;
      if (Math.abs(delta) >= 24) {
        dragged.current = true;
        onChange(delta > 0);
      }
    }}
    onPointerCancel={() => { startX.current = null; }}>
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none">
      <path d="m10 3-5 5 5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </button>;
}
