import { useTranslations } from 'next-intl';
import { useDueDate } from '@/projects/use-due-date';
import type { AiError } from './ai-error';
import styles from './ai-problem.module.css';

/** Why Trazzo IA did not do it, and what they can do. */
export function AiProblem({ error: { text, credits } }: { error: AiError }) {
  const t = useTranslations('ai');
  const date = useDueDate('');
  return (
    <p role="alert" className={styles.problem}>
      {text === 'noCredits' && credits
        ? t('errors.noCredits', {
            needed: credits.needed,
            left: credits.left,
            date: date(credits.renewsOn),
          })
        : t(`errors.${text === 'noCredits' ? 'failed' : text}`)}
    </p>
  );
}
