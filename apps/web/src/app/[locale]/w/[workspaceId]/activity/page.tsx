import type { ActivityEntry } from '@trazzo/contracts';
import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import Form from 'next/form';
import Link from 'next/link';
import { ListLink } from '@/components/list-link/list-link';
import { EventRow, eventHref } from '@/activity/event-row';
import rows from '@/activity/event-row.module.css';
import { Button } from '@/components/button/button';
import { Select } from '@/components/select/select';
import { addDays } from '@/projects/days';
import { dayIn, todayIn } from '@/projects/project-status';
import {
  getActivity,
  getMembers,
  getProjects,
  getWorkspace,
} from '@/server/api';
import { Empty, ListPage } from '../_shell/list-page';
import styles from './page.module.css';

const CLIENTS = 'client';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('activity');
  return { title: t('title') };
}

/** What happened in the workspace, day by day. */
export default async function ActivityPage({
  params,
  searchParams,
}: PageProps<'/[locale]/w/[workspaceId]/activity'>) {
  const { workspaceId } = await params;
  const { who, project, cursor: from } = await searchParams;
  const cursor = typeof from === 'string' ? from : undefined;
  const [{ profile }, projects, members, everything] = await Promise.all([
    getWorkspace(workspaceId),
    getProjects(workspaceId),
    getMembers(workspaceId),
    // Without filters, there is nothing to check before asking.
    who || project ? null : getActivity(workspaceId, { cursor }),
  ]);
  // What is not one of theirs is left out.
  const projectId = projects.find(({ id }) => id === project)?.id;
  const profileId = members.find(
    (member) => member.profileId === who,
  )?.profileId;
  const actor = who === CLIENTS ? CLIENTS : undefined;
  const { items, nextCursor } =
    everything ??
    (await getActivity(workspaceId, {
      projectId,
      profileId,
      actor,
      cursor,
    }));
  const t = await getTranslations('activity');
  const format = await getFormatter();
  const { timezone } = profile;
  const today = todayIn(timezone);
  const days = Map.groupBy(items, ({ createdAt }) =>
    dayIn(timezone, new Date(createdAt)),
  );
  const nameOf = (day: string) => {
    if (day === today) return t('today');
    if (day === addDays(today, -1)) return t('yesterday');
    return format.dateTime(new Date(day), {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
  };
  const timeOf = ({ createdAt }: ActivityEntry) =>
    format.dateTime(new Date(createdAt), {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      timeZone: timezone,
    });
  const filters = {
    ...((actor ?? profileId) && { who: actor ?? profileId }),
    ...(projectId && { project: projectId }),
  };
  const isFiltered = Object.keys(filters).length > 0;
  const path = `/w/${workspaceId}/activity`;
  return (
    <ListPage title={t('title')}>
      <Form action={path} className={styles.filters}>
        <label className={styles.filter}>
          {t('who')}
          <Select name="who" defaultValue={actor ?? profileId ?? ''}>
            <option value="">{t('everyone')}</option>
            <option value={CLIENTS}>{t('clients')}</option>
            {members.map(({ profileId: id, fullName }) => (
              <option key={id} value={id}>
                {fullName}
              </option>
            ))}
          </Select>
        </label>
        <label className={styles.filter}>
          {t('project')}
          <Select name="project" defaultValue={projectId ?? ''}>
            <option value="">{t('allProjects')}</option>
            {projects.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </Select>
        </label>
        <Button type="submit" variant="secondary">
          {t('filter')}
        </Button>
      </Form>
      {items.length === 0 && (
        <Empty>{t(isFiltered ? 'nothingFound' : 'empty')}</Empty>
      )}
      {[...days].map(([day, entries]) => (
        <section key={day} aria-labelledby={`day-${day}`}>
          <h2 id={`day-${day}`} className={styles.day}>
            {nameOf(day)}
          </h2>
          <ul className={rows.list}>
            {entries.map((entry) => {
              const href = eventHref(workspaceId, entry);
              return (
                <EventRow
                  key={entry.id}
                  entry={entry}
                  when={timeOf(entry)}
                  link={(text) =>
                    href ? <ListLink href={href}>{text}</ListLink> : text
                  }
                />
              );
            })}
          </ul>
        </section>
      ))}
      {nextCursor && (
        <Link
          href={{ pathname: path, query: { ...filters, cursor: nextCursor } }}
          className={rows.more}
        >
          {t('older')}
        </Link>
      )}
    </ListPage>
  );
}
