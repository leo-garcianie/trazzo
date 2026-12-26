'use client';

import Link from 'next/link';
import { useState, type ComponentProps } from 'react';

/**
 * One of many links to the same kind of page. The others ask for their page
 * as soon as they are seen; a whole list doing it makes everything else wait.
 * This one asks when someone is about to use it.
 */
export function ListLink(props: Omit<ComponentProps<typeof Link>, 'prefetch'>) {
  const [near, setNear] = useState(false);
  const approach = () => setNear(true);
  return (
    <Link
      {...props}
      prefetch={near ? null : false}
      onMouseEnter={approach}
      onFocus={approach}
      onTouchStart={approach}
    />
  );
}
