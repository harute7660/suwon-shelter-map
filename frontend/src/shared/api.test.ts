import { afterEach, expect, it, vi } from 'vitest';
import { apiFetch, DATASET_TIMEOUT_MS } from './api';
import { createDatasetResource } from './datasetResource';
import type { Dataset } from './types';

const dataset: Dataset<string> = { meta: { status: 'ready', message: '' }, items: ['shelter'] };

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('reports network failures in Korean and keeps server detail errors', async () => {
  const fetch = vi.fn()
    .mockRejectedValueOnce(new TypeError('Failed to fetch'))
    .mockResolvedValueOnce({ ok: false, status: 503, json: async () => ({ detail: '데이터 준비 중' }) });
  vi.stubGlobal('fetch', fetch);
  await expect(apiFetch('/shelters')).rejects.toThrow('네트워크와 서버 상태를 확인');
  await expect(apiFetch('/shelters')).rejects.toThrow('데이터 준비 중');
});

it('times out a stalled body, aborts the request, and recovers on explicit retry', async () => {
  vi.useFakeTimers();
  const fetch = vi.fn()
    .mockResolvedValueOnce({ ok: true, json: () => new Promise(() => {}) })
    .mockResolvedValueOnce({ ok: true, json: async () => dataset });
  vi.stubGlobal('fetch', fetch);
  const store = createDatasetResource(signal => apiFetch<Dataset<string>>('/shelters', { signal }, DATASET_TIMEOUT_MS));
  const unsubscribe = store.subscribe(vi.fn());
  await vi.advanceTimersByTimeAsync(DATASET_TIMEOUT_MS);
  expect(store.getSnapshot()).toMatchObject({ loading: false, data: null, error: expect.stringContaining('시간이 초과') });
  expect(fetch.mock.calls[0][1].signal.aborted).toBe(true);
  store.retry();
  await vi.advanceTimersByTimeAsync(0);
  expect(store.getSnapshot()).toEqual({ loading: false, data: dataset, error: null });
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(vi.getTimerCount()).toBe(0);
  unsubscribe();
});

it('propagates caller cancellation immediately and removes deadline/listener cleanup', async () => {
  vi.useFakeTimers();
  const fetch = vi.fn().mockImplementation(() => new Promise(() => {}));
  vi.stubGlobal('fetch', fetch);
  const controller = new AbortController();
  const removeListener = vi.spyOn(controller.signal, 'removeEventListener');
  const pending = apiFetch('/shelters', { signal: controller.signal }, DATASET_TIMEOUT_MS);
  const rejected = expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  controller.abort();
  await rejected;
  expect(fetch.mock.calls[0][1].signal.aborted).toBe(true);
  expect(removeListener).toHaveBeenCalledWith('abort', expect.any(Function));
  expect(vi.getTimerCount()).toBe(0);
});

it('does not issue an already-cancelled dataset request', async () => {
  vi.useFakeTimers();
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  const controller = new AbortController();
  controller.abort();
  await expect(apiFetch('/shelters', { signal: controller.signal }, DATASET_TIMEOUT_MS)).rejects.toMatchObject({ name: 'AbortError' });
  expect(fetch).not.toHaveBeenCalled();
  expect(vi.getTimerCount()).toBe(0);
});

it('keeps non-dataset requests uncached and passes the original caller signal', async () => {
  const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => [] });
  vi.stubGlobal('fetch', fetch);
  const signal = new AbortController().signal;
  await Promise.all([
    apiFetch('/routes/compare', { method: 'POST', signal }),
    apiFetch('/routes/compare', { method: 'POST', signal }),
  ]);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(fetch.mock.calls[0][1].signal).toBe(signal);
});
