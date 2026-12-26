import type { ActivityEntry, Notification } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Avatar } from '@/components/avatar/avatar';
import { EventText, useActorName } from './event-text';
import styles from './event-row.module.css';

/** Where to see what happened, if it is still there. */
export function eventHref(workspaceId: string, entry: ActivityEntry) {
  const { project, piece, type } = entry;
  if (!project) return null;
  const home = `/w/${workspaceId}/projects/${project.id}`;
  const gone = type === 'piece.deleted' || !piece;
  return gone ? home : `${home}/pieces/${piece.id}`;
}

export function EventRow({
  entry,
  reason,
  when,
  link,
  children,
}: {
  entry: ActivityEntry;
  reason?: Notification['kind'];
  when: string;
  /** Makes a link of the text, if there is somewhere to go. */
  link: (text: ReactNode) => ReactNode;
  children?: ReactNode;
}) {
  const t = useTranslations('events');
  const { actor, project, createdAt } = entry;
  const name = useActorName()(actor);
  return (
    <li className={styles.row}>
      <Avatar
        id={(actor?.kind === 'person' && actor.id) || undefined}
        name={name}
      />
      <div className={styles.text}>
        <p className={styles.what}>
          {link(<EventText entry={entry} reason={reason} />)}
        </p>
        <p className={styles.facts}>
          <time dateTime={createdAt}>{when}</time>
          {actor.kind === 'client' && <span>{t('client')}</span>}
          {project && <span>{project.name}</span>}
        </p>
      </div>
      {children}
    </li>
  );
}
