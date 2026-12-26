'use client';

import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { ListLink } from '@/components/list-link/list-link';
import { send } from '@/browser/api';

/** Going to see it is reading it. */
export function NotificationLink({
  id,
  href,
  isRead,
  children,
}: {
  id: string;
  href: string;
  isRead: boolean;
  children: ReactNode;
}) {
  const router = useRouter();
  async function read() {
    const error = await send('POST', '/me/notifications/read', { ids: [id] });
    // The count of the menu.
    if (!error) router.refresh();
  }
  return (
    <ListLink href={href} onClick={isRead ? undefined : () => void read()}>
      {children}
    </ListLink>
  );
}
