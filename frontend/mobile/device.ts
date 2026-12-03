type NativeDevice = {
  hasInternet(): boolean;
  needsOfflineNotice(): boolean;
  dismissOfflineNotice(): void;
  locate(id: number): void;
  cancelFix(id: number): void;
};

declare global { interface Window { ShelterDevice?: NativeDevice } }

export type DeviceFix = { latitude: number; longitude: number; accuracy: number };
const startupKey = 'shelter.offlineNotice.v1';

export function connected() { return window.ShelterDevice?.hasInternet() ?? navigator.onLine; }
export function needsOfflineNotice() {
  if (window.ShelterDevice) return window.ShelterDevice.needsOfflineNotice();
  let seen = false;
  try { seen = sessionStorage.getItem(startupKey) === '1'; } catch { /* A browser preview may disable storage. */ }
  return !seen && !connected();
}
export function finishOfflineNotice() {
  if (window.ShelterDevice) window.ShelterDevice.dismissOfflineNotice();
  else try { sessionStorage.setItem(startupKey, '1'); } catch { /* Keep the in-memory dismissal. */ }
}

const messages: Record<string, string> = {
  denied: '위치 권한이 꺼져 있어요. 앱 권한에서 위치를 허용하거나 장소를 검색해 주세요.',
  disabled: '기기의 위치 서비스를 켜거나 지도에서 직접 위치를 선택해 주세요.',
  approximate: '현재 권한으로 위치를 받기 어려워요. 정확한 위치를 허용하거나 장소를 선택해 주세요.',
  timeout: '위치 신호를 받지 못했어요. 창가나 트인 곳에서 다시 시도하거나 지도에서 선택해 주세요.',
  interrupted: '위치 확인이 중단됐어요. 다시 시도하거나 장소를 선택해 주세요.',
};

export function getDeviceFix(id: number, signal: AbortSignal): Promise<DeviceFix> {
  const device = window.ShelterDevice;
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      signal.removeEventListener('abort', abort);
      window.removeEventListener('shelter:fix', receive);
    };
    const abort = () => { cleanup(); device?.cancelFix(id); reject(new DOMException('위치 확인 취소', 'AbortError')); };
    function finish(fix?: DeviceFix, error?: string) {
      cleanup();
      if (signal.aborted) return;
      if (error || !fix || !Number.isFinite(fix.latitude) || !Number.isFinite(fix.longitude)
          || !Number.isFinite(fix.accuracy) || fix.accuracy < 0) {
        reject(new Error(messages[error ?? ''] ?? '위치를 확인하지 못했어요. 장소를 검색하거나 지도에서 선택해 주세요.'));
      } else resolve(fix);
    }
    function receive(event: Event) {
      const reply = (event as CustomEvent<DeviceFix & {id: number; error: string}>).detail;
      if (reply?.id === id) finish(reply, reply.error);
    }
    if (signal.aborted) { abort(); return; }
    signal.addEventListener('abort', abort, { once: true });
    if (device) {
      window.addEventListener('shelter:fix', receive);
      device.locate(id);
    } else if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        position => finish(position.coords),
        err => finish(undefined, err.code === 1 ? 'denied' : err.code === 3 ? 'timeout' : 'disabled'),
        { enableHighAccuracy: true, timeout: 30_000, maximumAge: 30_000 },
      );
    } else finish(undefined, 'disabled');
  });
}
