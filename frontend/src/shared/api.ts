import { useMemo, useSyncExternalStore } from 'react';
import { createDatasetResource, type DatasetResourceStore } from './datasetResource';
import type { Dataset, Resource } from './types';

export const DATASET_TIMEOUT_MS = 15_000;

async function fetchJson<T>(url: string, options: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${url}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...options.headers },
    });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    if (error instanceof TypeError) {
      throw new Error('서버에 연결하지 못했습니다. 네트워크와 서버 상태를 확인한 뒤 다시 시도해 주세요.');
    }
    throw error;
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(typeof body.detail === 'string' ? body.detail : `서버 응답 오류 (${response.status})`);
  }
  return response.json();
}

// Deadlines are opt-in so route/search callers retain their existing signal behavior.
export async function apiFetch<T>(url: string, options: RequestInit = {}, timeoutMs = 0): Promise<T> {
  if (timeoutMs <= 0) return fetchJson<T>(url, options);

  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let onAbort: (() => void) | undefined;
  const cancelled = new Promise<never>((_, reject) => {
    onAbort = () => {
      const reason = options.signal?.reason ?? new DOMException('요청이 취소되었습니다.', 'AbortError');
      controller.abort(reason);
      reject(reason);
    };
    if (options.signal?.aborted) {
      onAbort();
      return;
    }
    options.signal?.addEventListener('abort', onAbort, { once: true });
    timer = setTimeout(() => {
      const error = new Error('데이터 요청 시간이 초과되었습니다. 잠시 후 다시 시도해 주세요.');
      controller.abort(error);
      reject(error);
    }, timeoutMs);
  });
  try {
    // Race also covers a stalled response body, not just receipt of HTTP headers.
    return await Promise.race([
      cancelled,
      controller.signal.aborted
        ? Promise.reject(controller.signal.reason)
        : fetchJson<T>(url, { ...options, signal: controller.signal }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
    if (onAbort) options.signal?.removeEventListener('abort', onAbort);
  }
}

// Only useDataset reads share this session cache; POST routes and searches never do.
const datasets = new Map<string, DatasetResourceStore<unknown>>();

export type RetryableResource<T> = Resource<T> & { retry: () => void };

export function useDataset<T>(path: string): RetryableResource<T> {
  const store = useMemo(() => {
    let current = datasets.get(path);
    if (!current) {
      current = createDatasetResource(signal => apiFetch<Dataset<unknown>>(path, { signal }, DATASET_TIMEOUT_MS));
      datasets.set(path, current);
    }
    return current as DatasetResourceStore<T>;
  }, [path]);
  const resource = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  return { ...resource, retry: store.retry };
}
