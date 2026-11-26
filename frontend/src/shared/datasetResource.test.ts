import { expect, it, vi } from 'vitest';
import { createDatasetResource } from './datasetResource';
import type { Dataset } from './types';

const ready: Dataset<string> = { meta: { status: 'ready', message: '' }, items: ['first'] };
const fresh: Dataset<string> = { ...ready, items: ['second'] };

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

it('shares concurrent readers and ignores repeated retry clicks while pending', async () => {
  const pending = deferred<Dataset<string>>();
  const load = vi.fn().mockReturnValue(pending.promise);
  const store = createDatasetResource<string>(load);
  const first = store.subscribe(vi.fn());
  const second = store.subscribe(vi.fn());
  store.retry();
  store.retry();
  expect(load).toHaveBeenCalledTimes(1);
  first();
  await Promise.resolve();
  expect(load.mock.calls[0][0].aborted).toBe(false);
  pending.resolve(ready);
  await pending.promise;
  expect(store.getSnapshot()).toEqual({ data: ready, loading: false, error: null });
  second();
  await Promise.resolve();
  const remount = store.subscribe(vi.fn());
  expect(load).toHaveBeenCalledTimes(1);
  remount();
});

it('recovers from a failure only when retried and keeps the retry callback stable', async () => {
  const load = vi.fn().mockRejectedValueOnce(new Error('연결 실패')).mockResolvedValueOnce(ready);
  const store = createDatasetResource<string>(load);
  const retry = store.retry;
  const first = store.subscribe(vi.fn());
  await Promise.resolve();
  expect(store.getSnapshot()).toEqual({ data: null, loading: false, error: '연결 실패' });
  const second = store.subscribe(vi.fn());
  expect(load).toHaveBeenCalledTimes(1);
  retry();
  expect(store.getSnapshot()).toMatchObject({ loading: true, error: null });
  await Promise.resolve();
  expect(store.getSnapshot()).toEqual({ data: ready, loading: false, error: null });
  expect(store.retry).toBe(retry);
  first();
  second();
});

it('preserves loaded data when refresh fails or the backend returns not_loaded', async () => {
  const load = vi.fn().mockResolvedValueOnce(ready)
    .mockRejectedValueOnce(new Error('새로고침 실패'))
    .mockResolvedValueOnce({ meta: { status: 'not_loaded', message: '서버 데이터 준비 중' }, items: [] });
  const store = createDatasetResource<string>(load);
  const unsubscribe = store.subscribe(vi.fn());
  await Promise.resolve();
  store.retry();
  expect(store.getSnapshot()).toEqual({ data: ready, loading: true, error: null });
  await Promise.resolve();
  expect(store.getSnapshot()).toEqual({ data: ready, loading: false, error: '새로고침 실패' });
  store.retry();
  await Promise.resolve();
  expect(store.getSnapshot()).toEqual({ data: ready, loading: false, error: '서버 데이터 준비 중' });
  unsubscribe();
});

it('keeps an immediate StrictMode remount on the same request', async () => {
  const pending = deferred<Dataset<string>>();
  const load = vi.fn().mockReturnValue(pending.promise);
  const store = createDatasetResource<string>(load);
  const first = store.subscribe(vi.fn());
  first();
  const second = store.subscribe(vi.fn());
  await Promise.resolve();
  expect(load).toHaveBeenCalledTimes(1);
  expect(load.mock.calls[0][0].aborted).toBe(false);
  pending.resolve(ready);
  await pending.promise;
  second();
});

it.each(['resolve', 'reject'] as const)('aborts an abandoned request and ignores its late %s after remount', async outcome => {
  const abandoned = deferred<Dataset<string>>();
  const current = deferred<Dataset<string>>();
  const load = vi.fn().mockReturnValueOnce(abandoned.promise).mockReturnValueOnce(current.promise);
  const store = createDatasetResource<string>(load);
  const first = store.subscribe(vi.fn());
  first();
  await Promise.resolve();
  expect(load.mock.calls[0][0].aborted).toBe(true);
  const second = store.subscribe(vi.fn());
  current.resolve(fresh);
  await current.promise;
  if (outcome === 'resolve') abandoned.resolve(ready);
  else abandoned.reject(new Error('old failure'));
  await abandoned.promise.catch(() => {});
  expect(store.getSnapshot()).toEqual({ data: fresh, loading: false, error: null });
  second();
});
