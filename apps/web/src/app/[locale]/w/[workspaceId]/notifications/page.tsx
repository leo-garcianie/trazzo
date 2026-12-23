import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getFormatter, getMessages, getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { EventRow, eventHref } from '@/activity/event-row';
import rows from '@/activity/event-row.module.css';
import { getNotifications, getWorkspace } from '@/server/api';
import { Empty, ListPage } from '../_shell/list-page';
import { NotificationLink } from './notification-link';
import { ReadAll } from './read-all';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('notifications');
  return { title: t('title') };
}

/** What someone did that this person has to know, of all their workspaces. */
export default async function NotificationsPage({
  params,
  searchParams,
}: PageProps<'/[locale]/w/[workspaceId]/notifications'>) {
  const { workspaceId } = await params;
  const { cursor } = await searchParams;
  const [{ profile }, { items, nextCursor, unread }] = await Promise.all([
    getWorkspace(workspaceId),
    getNotifications(typeof cursor === 'string' ? cursor : undefined),
  ]);
  const t = await getTranslations('notifications');
  const format = await getFormatter();
  const { notifications } = await getMessages();
  return (
    <NextIntlClientProvider messages={{ notifications }}>
      <ListPage title={t('title')} intro={t('unread', { count: unread })}>
        {unread > 0 && <ReadAll />}
        {items.length === 0 ? (
          <Empty>{t('empty')}</Empty>
        ) : (
          <ul className={rows.list}>
            {items.map(({ id, kind, entry, readAt, workspaceId }) => {
              const href = eventHref(workspaceId, entry);
              return (
                <EventRow
                  key={id}
                  entry={entry}
                  reason={kind}
                  when={format.dateTime(new Date(entry.createdAt), {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                    hourCycle: 'h23',
                    timeZone: profile.timezone,
                  })}
                  link={(text) =>
                    href ? (
                      <NotificationLink
                        id={id}
                        href={href}
                        isRead={readAt !== null}
                      >
                        {text}
                      </NotificationLink>
                    ) : (
                      text
                    )
                  }
                >
                  {!readAt && (
                    <span
                      role="img"
                      aria-label={t('isUnread')}
                      className={rows.unread}
                    />
                  )}
                </EventRow>
              );
            })}
          </ul>
        )}
        {nextCursor && (
          <Link
            href={{
              pathname: `/w/${workspaceId}/notifications`,
              query: { cursor: nextCursor },
            }}
            className={rows.more}
          >
            {t('older')}
          </Link>
        )}
      </ListPage>
    </NextIntlClientProvider>
  );
}
