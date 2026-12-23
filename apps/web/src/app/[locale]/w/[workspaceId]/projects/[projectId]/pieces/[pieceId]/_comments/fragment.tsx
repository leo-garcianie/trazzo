'use client';

import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

/** A part of the text, counting letters of `plainText`. */
export type Fragment = { start: number; quote: string };

const FragmentContext = createContext<{
  /** What the next comment is about. */
  fragment: Fragment | null;
  choose: (fragment: Fragment | null) => void;
}>({ fragment: null, choose: () => {} });

export const useFragment = () => useContext(FragmentContext);

/** The text and the comments are apart in the page, and share this. */
export function FragmentProvider({ children }: { children: ReactNode }) {
  const [fragment, choose] = useState<Fragment | null>(null);
  const value = useMemo(() => ({ fragment, choose }), [fragment]);
  return <FragmentContext value={value}>{children}</FragmentContext>;
}
