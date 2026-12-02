import { useSyncExternalStore } from 'react';

export type Page = 'pedir' | 'ofertas' | 'minhas' | 'ajuda';
const subscribe = (listener: () => void) => {
  window.addEventListener('hashchange', listener);
  return () => window.removeEventListener('hashchange', listener);
};
const getHash = () => window.location.hash;

/** Hash routes work on static hosts and preserve shareable ride URLs after reload. */
export function useHashRoute() {
  const hash = useSyncExternalStore(subscribe, getHash);
  const [path, address] = hash.slice(1).split('/');
  const page: Page = ['pedir', 'ofertas', 'minhas', 'ajuda'].includes(path) ? path as Page : 'pedir';
  return {
    page,
    rideAddress: address || null,
    openRide: (ride: string) => { window.location.hash = `${page}/${ride}`; },
    closeRide: () => { window.location.hash = page; },
  };
}
