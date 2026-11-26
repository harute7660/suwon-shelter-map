import { describe, expect, it } from 'vitest';
import { getSunlight, koreanTime } from './solar';

const SUWON = { latitude: 37.3005, longitude: 127.0358 };
const NOON = new Date('2026-11-13T12:00:00+09:00');
const koreanDate = (date: Date | null) => date?.toLocaleDateString('en-CA', { timeZone: 'Asia/Seoul' });

describe('sunlight at the selected Korean location', () => {
  it('uses Korean clock time independently of the runtime time zone', () => {
    expect(koreanTime(new Date('2026-11-12T15:00:00Z'))).toBe('00:00');
    expect(koreanTime(NOON)).toBe('12:00');
  });

  it('finds today’s sunset before dawn and stays in night mode', () => {
    const beforeDawn = getSunlight(SUWON, new Date('2026-11-13T00:05:00+09:00'));
    expect(beforeDawn.isDay).toBe(false);
    expect(koreanDate(beforeDawn.sunset)).toBe('2026-11-13');
    expect(koreanDate(beforeDawn.nextSunrise)).toBe('2026-11-13');
    expect(beforeDawn.remaining).toMatch(/^일몰까지 \d+시간/);
  });

  it('changes to daylight at sunrise and night at sunset without a zero-minute countdown', () => {
    const day = getSunlight(SUWON, NOON);
    expect(day.isDay).toBe(true);
    expect(day.altitude).toBeGreaterThan(0);
    expect(day.azimuth).toBeGreaterThanOrEqual(0);
    expect(day.azimuth).toBeLessThan(360);
    expect(getSunlight(SUWON, new Date(day.sunrise!.getTime() - 1)).isDay).toBe(false);
    expect(getSunlight(SUWON, day.sunrise!).isDay).toBe(true);
    expect(getSunlight(SUWON, new Date(day.sunset!.getTime() - 1)).remaining).toBe('일몰까지 1분');
    const sunset = getSunlight(SUWON, day.sunset!);
    expect(sunset.isDay).toBe(false);
    expect(sunset.remaining).toBe('오늘 일몰 지남');
    expect(koreanDate(sunset.nextSunrise)).toBe('2026-11-14');
  });

  it('resets the sunset countdown at Korean midnight, not UTC midnight', () => {
    const before = getSunlight(SUWON, new Date('2026-11-13T23:59:59+09:00'));
    const after = getSunlight(SUWON, new Date('2026-11-14T00:00:00+09:00'));
    expect(before.remaining).toBe('오늘 일몰 지남');
    expect(after.remaining).toMatch(/^일몰까지 /);
    expect(koreanDate(after.sunset)).toBe('2026-11-14');
    expect(after.isDay).toBe(false);
  });

  it('recalculates the sunset when the selected coordinates change', () => {
    const east = getSunlight({ latitude: 37.3005, longitude: 131 }, NOON);
    const west = getSunlight({ latitude: 37.3005, longitude: 125 }, NOON);
    expect(east.sunset!.getTime()).toBeLessThan(west.sunset!.getTime());
  });

  it('handles a missing sunset without invalid countdowns or dates', () => {
    const polarDay = getSunlight({ latitude: 89, longitude: 0 }, new Date('2026-06-21T12:00:00+09:00'));
    expect(polarDay.isDay).toBe(true);
    expect(polarDay.sunset).toBeNull();
    expect(polarDay.remaining).toBe('일몰 시각 확인 불가');
  });
});
