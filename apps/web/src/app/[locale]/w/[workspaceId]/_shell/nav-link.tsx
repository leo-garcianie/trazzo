'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { ListLink } from '@/components/list-link/list-link';

/** A link that knows when it is the page being shown. */
export function NavLink({
  href,
  className,
  section,
  inList,
  children,
}: {
  href: string;
  className: string;
  /** The start of the addresses that are part of it, if there are several. */
  section?: string;
  /** There can be many like it. */
  inList?: boolean;
  children: ReactNode;
}) {
  const path = usePathname();
  const current = section ? path.startsWith(section) : path === href;
  const Go = inList ? ListLink : Link;
  return (
    <Go
      href={href}
      className={className}
      aria-current={current ? 'page' : undefined}
    >
      {children}
    </Go>
  );
}
