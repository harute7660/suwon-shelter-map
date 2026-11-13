import { getPosition, getTimes } from 'suncalc';
import type { Point } from '../../shared/types';

const KOREA_OFFSET_MINUTES = 540;
const DAY_MS = 24 * 60 * 60 * 1000;
const clock = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

export type Sunlight = {
  now: Date;
  isDay: boolean;
  sunrise: Date | null;
  sunset: Date | null;
  nextSunrise: Date | null;
  remaining: string;
  azimuth: number;
  altitude: number;
};

function validDate(value: Date | null): Date | null {
  return value && Number.isFinite(value.getTime()) ? value : null;
}

export function koreanTime(date: Date): string {
  return Number.isFinite(date.getTime()) ? clock.format(date) : '—';
}

export function getSunlight(point: Point, now: Date): Sunlight {
  // SunCalc v2 uses degrees and a north-based clockwise azimuth. Explicit +09:00
  // selects the Korean calendar day even if the browser uses another time zone.
  const times = getTimes(now, point.latitude, point.longitude, 0, KOREA_OFFSET_MINUTES);
  const position = getPosition(now, point.latitude, point.longitude);
  const sunrise = validDate(times.sunrise);
  const sunset = validDate(times.sunset);
  const timestamp = now.getTime();
  const nextSunrise = sunrise && sunrise.getTime() > timestamp ? sunrise : validDate(
    getTimes(new Date(timestamp + DAY_MS), point.latitude, point.longitude, 0, KOREA_OFFSET_MINUTES).sunrise,
  );
  const isDay = sunrise && sunset
    ? timestamp >= sunrise.getTime() && timestamp < sunset.getTime()
    : Boolean(times.alwaysUp);

  let remaining = '일몰 시각 확인 불가';
  if (sunset) {
    const difference = sunset.getTime() - timestamp;
    if (difference <= 0) remaining = '오늘 일몰 지남';
    else {
      const minutes = Math.ceil(difference / 60_000);
      const hours = Math.floor(minutes / 60);
      const rest = minutes % 60;
      const duration = hours ? `${hours}시간${rest ? ` ${rest}분` : ''}` : `${minutes}분`;
      remaining = `일몰까지 ${duration}`;
    }
  }

  return {
    now, isDay, sunrise, sunset, nextSunrise, remaining,
    azimuth: Number.isFinite(position.azimuth) ? position.azimuth : 0,
    altitude: Number.isFinite(position.altitude) ? position.altitude : -90,
  };
}
