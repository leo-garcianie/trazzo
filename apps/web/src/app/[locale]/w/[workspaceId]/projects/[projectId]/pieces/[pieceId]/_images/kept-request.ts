import { useSyncExternalStore } from 'react';

const nameOf = (pieceId: string) => `trazzo-images-${pieceId}`;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/**
 * The images asked for a piece that nobody has chosen or discarded yet. They
 * go on without the page and are already paid: they have to be found again.
 */
export function useKeptRequest(pieceId: string) {
  const name = nameOf(pieceId);
  const id = useSyncExternalStore(
    subscribe,
    () => window.localStorage.getItem(name),
    () => null,
  );
  const keep = (id: string | null) => {
    if (id) window.localStorage.setItem(name, id);
    else window.localStorage.removeItem(name);
    listeners.forEach((listener) => listener());
  };
  return [id, keep] as const;
}
