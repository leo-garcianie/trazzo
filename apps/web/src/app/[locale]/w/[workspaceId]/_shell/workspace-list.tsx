import type { Workspace } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { Icon } from '@/components/icon/icon';
import styles from './workspace-list.module.css';

export function WorkspaceList({
  workspaces,
  current,
}: {
  workspaces: Workspace[];
  current: string;
}) {
  const t = useTranslations('workspace');
  return (
    <section>
      <h2 className={styles.heading}>{t('workspaces')}</h2>
      <ul className={styles.list}>
        {workspaces.map(({ id, name }) => (
          <li key={id}>
            {/* Loads the page again, so nothing of the other one is left. */}
            <a
              href={`/w/${id}`}
              className={styles.workspace}
              aria-current={id === current ? 'true' : undefined}
            >
              {name}
              {id === current && <Icon name="check" size={14} />}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
