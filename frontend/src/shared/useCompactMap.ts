import { useSyncExternalStore } from 'react';

const query = '(max-width: 959px)';
function subscribe(notify: () => void) {
  const media = window.matchMedia(query);
  media.addEventListener('change', notify);
  return () => media.removeEventListener('change', notify);
}
const isCompact = () => window.matchMedia(query).matches;
const desktop = () => false;

export function useCompactMap() {
  return useSyncExternalStore(subscribe, isCompact, desktop);
}
