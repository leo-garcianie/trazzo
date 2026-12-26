'use client';

import type { CreateThread } from '@trazzo/contracts';
import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

type Anchor = NonNullable<CreateThread['anchor']>;
export type Fragment = Omit<Extract<Anchor, { type: 'text' }>, 'type'>;
export type Point = Extract<Anchor, { type: 'point' }>;

type Target = {
  /** A part of a text, or a point of an image. */
  anchor: Exclude<Anchor, { type: 'general' }>;
  /** Not while they are still moving the point. */
  ready: boolean;
};

const TargetContext = createContext<{
  /** What the next comment is about. */
  target: Target | null;
  choose: (target: Target | null) => void;
}>({ target: null, choose: () => {} });

export const useTarget = () => useContext(TargetContext);

/** What is seen and its comments are apart in the page, and share this. */
export function TargetProvider({ children }: { children: ReactNode }) {
  const [target, choose] = useState<Target | null>(null);
  const value = useMemo(() => ({ target, choose }), [target]);
  return <TargetContext value={value}>{children}</TargetContext>;
}
