'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

/** A link that knows when it is the page being shown. */
export function NavLink({
  href,
  className,
  section,
  children,
}: {
  href: string;
  className: string;
  /** The start of the addresses that are part of it, if there are several. */
  section?: string;
  children: ReactNode;
}) {
  const path = usePathname();
  const current = section ? path.startsWith(section) : path === href;
  return (
    <Link
      href={href}
      className={className}
      aria-current={current ? 'page' : undefined}
    >
      {children}
    </Link>
  );
}
