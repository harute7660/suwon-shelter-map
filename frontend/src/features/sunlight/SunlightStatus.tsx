import { koreanTime, type Sunlight } from './solar';
import './sunlight.css';

export function SunlightStatus({ sunlight, label }: { sunlight: Sunlight; label: string }) {
  return <details className={`sunlight-status ${sunlight.isDay ? 'day' : 'night'}`}
    onBlur={event => {
      if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
    }}
    onKeyDown={event => {
      if (event.key === 'Escape' && event.currentTarget.open) {
        event.currentTarget.open = false;
        event.currentTarget.querySelector('summary')?.focus();
      }
    }}>
    <summary aria-label={`일조 정보: ${sunlight.remaining}`}>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
        {sunlight.isDay ? <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" /></>
          : <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />}
      </svg>
      <time dateTime={sunlight.now.toISOString()}>{koreanTime(sunlight.now)}</time>
      <span className="sunlight-divider" />
      <strong>{sunlight.remaining}</strong><span className="sunlight-chevron">⌃</span>
    </summary>
    <div className="sunlight-detail">
      <strong>{sunlight.isDay ? '낮 지도' : '밤 지도'} · 자동</strong>
      <span>{label} · 한국 시간 기준</span>
      <div><span>오늘 일몰</span><b>{sunlight.sunset ? koreanTime(sunlight.sunset) : '정보 없음'}</b></div>
      {!sunlight.isDay && <div><span>다음 일출</span><b>{sunlight.nextSunrise ? koreanTime(sunlight.nextSunrise) : '정보 없음'}</b></div>}
      <small>선택 위치의 일출·일몰로 전환합니다.<br />날씨·주변 건물에 따른 밝기는 반영하지 않습니다.</small>
    </div>
  </details>;
}
