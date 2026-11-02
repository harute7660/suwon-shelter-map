import { useEffect, useState } from 'react';
import type { Dataset, Resource } from './types';

export async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api${url}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(typeof body.detail === 'string' ? body.detail : `서버 응답 오류 (${response.status})`);
  }
  return response.json();
}

export function useDataset<T>(path: string): Resource<T> {
  const [resource, setResource] = useState<Resource<T>>({ data: null, loading: true, error: null });
  useEffect(() => {
    const controller = new AbortController();
    apiFetch<Dataset<T>>(path, { signal: controller.signal })
      .then(data => setResource({ data, loading: false, error: null }))
      .catch(error => {
        if (!controller.signal.aborted) setResource({ data: null, loading: false, error: String(error.message) });
      });
    return () => controller.abort();
  }, [path]);
  return resource;
}
