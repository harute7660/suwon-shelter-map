import { afterEach, expect, it, vi } from 'vitest';
import { connected, finishOfflineNotice, getDeviceFix, needsOfflineNotice } from './device';

afterEach(() => vi.unstubAllGlobals());

function native() {
  const device = {
    hasInternet: vi.fn(() => false), needsOfflineNotice: vi.fn(() => true),
    dismissOfflineNotice: vi.fn(), locate: vi.fn(), cancelFix: vi.fn(),
  };
  vi.stubGlobal('window', Object.assign(new EventTarget(), { ShelterDevice: device }));
  vi.stubGlobal('navigator', { onLine: true });
  return device;
}

it('uses Android internet validation even when the browser reports a network', () => {
  const device = native();
  expect(connected()).toBe(false);
  expect(needsOfflineNotice()).toBe(true);
  finishOfflineNotice();
  expect(device.dismissOfflineNotice).toHaveBeenCalledOnce();
});

it('discards a cancelled fix when a later request is pending', async () => {
  const device = native();
  const controller = new AbortController();
  const first = getDeviceFix(1, controller.signal);
  controller.abort();
  await expect(first).rejects.toMatchObject({ name: 'AbortError' });
  expect(device.cancelFix).toHaveBeenCalledWith(1);
  const second = getDeviceFix(2, new AbortController().signal);
  window.dispatchEvent(new CustomEvent('shelter:fix', { detail: { id: 1, error: 'timeout' } }));
  const point = { latitude: 37.3004, longitude: 127.0356, accuracy: 6 };
  window.dispatchEvent(new CustomEvent('shelter:fix', { detail: { id: 2, ...point } }));
  await expect(second).resolves.toMatchObject(point);
});

it.each([['denied', '위치 권한'], ['disabled', '위치 서비스'], ['timeout', '위치 신호']])(
  'explains the next step after %s', async (error, message) => {
    native();
    const result = getDeviceFix(1, new AbortController().signal);
    window.dispatchEvent(new CustomEvent('shelter:fix', { detail: { id: 1, error } }));
    await expect(result).rejects.toThrow(message);
  },
);
