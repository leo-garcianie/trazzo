'use client';

import Link from 'next/link';
import { useState, type ComponentProps } from 'react';

/**
 * One of many links to the same kind of page. The others ask for their page
 * as soon as they are seen; a whole list doing it makes everything else wait.
 * This one asks when someone is about to use it, and then for all of it.
 */
export function ListLink({
  alone,
  ...props
}: Omit<ComponentProps<typeof Link>, 'prefetch'> & {
  /** It is not in a list: what is always the same is asked for at once. */
  alone?: boolean;
}) {
  const [near, setNear] = useState(false);
  const approach = () => setNear(true);
  return (
    <Link
      {...props}
      prefetch={near || (alone ? null : false)}
      onMouseEnter={approach}
      onFocus={approach}
      onTouchStart={approach}
    />
  );
}
