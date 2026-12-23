import type { AiMessage } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { Formatted } from './formatted';
import { Proposal } from './proposal';
import styles from './chat.module.css';

export function Answer({
  message: { id, content, sources, proposal, status },
  projectHref,
  projectId,
  canAdd,
}: {
  message: AiMessage;
  projectHref: string;
  projectId: string;
  canAdd: boolean;
}) {
  const t = useTranslations('ai');
  return (
    <article aria-label={t('answer')} className={styles.answer}>
      {sources.length > 0 && (
        <details className={styles.sources}>
          <summary>{t('sources', { count: sources.length })}</summary>
          <ul>
            {sources.map(({ pieceId, title }) => (
              <li key={pieceId}>
                <Link href={`${projectHref}/pieces/${pieceId}`}>{title}</Link>
              </li>
            ))}
          </ul>
        </details>
      )}
      <Formatted text={content} />
      {status === 'stopped' && <p className={styles.note}>{t('stopped')}</p>}
      {proposal && (
        <Proposal
          messageId={id}
          pieces={proposal}
          projectId={projectId}
          projectHref={projectHref}
          canAdd={canAdd}
        />
      )}
    </article>
  );
}
