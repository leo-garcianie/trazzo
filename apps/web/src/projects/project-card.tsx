import type { Project } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { ListLink } from '@/components/list-link/list-link';
import { Avatar } from '@/components/avatar/avatar';
import { Cover } from '@/components/cover/cover';
import { ProjectChip } from './project-chip';
import { countPieces } from './project-status';
import { useDueDate } from './use-due-date';
import styles from './project-card.module.css';

export function ProjectCard({
  project,
  today,
}: {
  project: Project;
  today: string;
}) {
  const t = useTranslations('project');
  const dueDate = useDueDate(today);
  const { id, workspaceId, name, cover, lead, dueOn, pieces } = project;
  return (
    <article className={styles.card}>
      <div className={styles.cover}>
        <Cover cover={cover} />
      </div>
      <div className={styles.body}>
        <h3 className={styles.name}>
          <ListLink
            href={`/w/${workspaceId}/projects/${id}`}
            className={styles.link}
          >
            {name}
          </ListLink>
        </h3>
        <p className={styles.facts}>
          <span>{t('pieces', { count: countPieces(pieces) })}</span>
          {dueOn && <time dateTime={dueOn}>{dueDate(dueOn)}</time>}
        </p>
        <div className={styles.foot}>
          {lead && (
            <Avatar
              id={lead.id}
              name={lead.fullName}
              label={lead.fullName}
              size="small"
            />
          )}
          <span className={styles.chip}>
            <ProjectChip project={project} today={today} />
          </span>
        </div>
      </div>
    </article>
  );
}
