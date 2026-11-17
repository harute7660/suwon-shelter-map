import type { Dataset, Resource } from './types';

export type DatasetResourceStore<T> = {
  getSnapshot: () => Resource<T>;
  subscribe: (listener: () => void) => () => void;
  retry: () => void;
};

/** One static dataset per path, shared by all mounted readers for this page session. */
export function createDatasetResource<T>(load: (signal: AbortSignal) => Promise<Dataset<T>>): DatasetResourceStore<T> {
  let resource: Resource<T> = { data: null, loading: true, error: null };
  let request: AbortController | null = null;
  const listeners = new Set<() => void>();

  function publish(next: Resource<T>) {
    resource = next;
    listeners.forEach(listener => listener());
  }

  function retry() {
    if (request) return;
    const current = new AbortController();
    request = current;
    publish({ ...resource, loading: true, error: null });
    void (async () => {
      try {
        const data = await load(current.signal);
        if (request !== current || current.signal.aborted) return;
        if (data.meta.status === 'not_loaded') {
          throw new Error(data.meta.message || '데이터가 아직 준비되지 않았습니다. 잠시 후 다시 시도해 주세요.');
        }
        request = null;
        publish({ data, loading: false, error: null });
      } catch (error) {
        if (request !== current || current.signal.aborted) return;
        request = null;
        publish({ ...resource, loading: false, error: error instanceof Error ? error.message : '데이터를 불러오지 못했습니다. 다시 시도해 주세요.' });
      }
    })();
  }

  return {
    getSnapshot: () => resource,
    retry,
    subscribe(listener) {
      listeners.add(listener);
      if (!resource.data && !resource.error) retry();
      return () => {
        listeners.delete(listener);
        // React StrictMode re-subscribes immediately; keep that request alive.
        queueMicrotask(() => {
          if (listeners.size || !request) return;
          const previous = request;
          request = null;
          previous.abort();
          resource = { ...resource, loading: !resource.data && !resource.error };
        });
      };
    },
  };
}
