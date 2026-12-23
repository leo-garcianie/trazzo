import {
  IMAGE_COUNTS,
  IMAGE_CREDITS,
  imageFormatSchema,
  imageRequestSchema,
  usageSchema,
  type CreateImages,
  type Usage,
} from '@trazzo/contracts';
import { useLocale, useTranslations } from 'next-intl';
import Image from 'next/image';
import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type SubmitEvent,
} from 'react';
import { needsExample, toAiError, type AiError } from '@/ai/ai-error';
import { AiProblem } from '@/ai/ai-problem';
import { ask } from '@/browser/api';
import { Button } from '@/components/button/button';
import dialogStyles from '@/components/dialog/dialog.module.css';
import { formatNumber } from '@/i18n/numbers';
import { useDueDate } from '@/projects/use-due-date';
import styles from './images.module.css';

type Count = CreateImages['count'];

/** What to draw, and what it costs before asking for it. */
export function AskImages({
  projectId,
  workspaceId,
  onAsked,
  onClose,
}: {
  projectId: string;
  workspaceId: string;
  onAsked: (requestId: string) => void;
  onClose: () => void;
}) {
  const t = useTranslations('images');
  const locale = useLocale();
  const date = useDueDate('');
  const [count, setCount] = useState<Count>(4);
  const [credits, setCredits] = useState<Usage['credits'] | null>(null);
  const [error, setError] = useState<AiError | null>(null);
  const [pending, start] = useTransition();
  /** Asking again for the same thing does not pay for it twice. */
  const last = useRef({ asked: '', key: '' });

  useEffect(() => {
    void ask('GET', `/workspaces/${workspaceId}/usage`, usageSchema).then(
      ({ data }) => setCredits(data?.credits ?? null),
    );
  }, [workspaceId]);

  const cost = count * IMAGE_CREDITS;
  const enough = !credits || credits.left >= cost;
  /** The most they can pay. */
  const possible = IMAGE_COUNTS.findLast(
    (count) => credits && count * IMAGE_CREDITS <= credits.left,
  );
  const number = (value: number) => formatNumber(locale, value);

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const images = { prompt: form.get('prompt'), format: form.get('format') };
    const body = { ...images, count };
    const asked = JSON.stringify(body);
    if (last.current.asked !== asked)
      last.current = { asked, key: crypto.randomUUID() };
    start(async () => {
      const { data, ...problem } = await ask(
        'POST',
        `/projects/${projectId}/images`,
        imageRequestSchema,
        body,
        { 'idempotency-key': last.current.key },
      );
      if (data) onAsked(data.id);
      else setError(toAiError(problem.error!, problem.details));
    });
  }

  return (
    <form onSubmit={submit}>
      <div className={dialogStyles.fields}>
        <label className={dialogStyles.wide}>
          {t('prompt')}
          <textarea
            name="prompt"
            rows={4}
            required
            maxLength={2000}
            placeholder={t('placeholder')}
            className={dialogStyles.input}
          />
        </label>
        <label>
          {t('format')}
          <select name="format" className={dialogStyles.input}>
            {imageFormatSchema.options.map((format) => (
              <option key={format} value={format}>
                {t(`formats.${format}`)}
              </option>
            ))}
          </select>
        </label>
        <fieldset className={styles.counts}>
          <legend>{t('count')}</legend>
          {IMAGE_COUNTS.map((option) => (
            <label key={option}>
              <input
                type="radio"
                name="count"
                checked={option === count}
                onChange={() => setCount(option)}
                className="visually-hidden"
              />
              {option}
            </label>
          ))}
        </fieldset>
        <p className={styles.note}>{t('kit')}</p>
        <p role="status" className={enough ? styles.cost : styles.short}>
          {t('cost', { count, each: IMAGE_CREDITS, total: number(cost) })}{' '}
          {credits && t('left', { left: number(credits.left) })}{' '}
          {credits &&
            !enough &&
            (possible
              ? t('fewer', {
                  count: possible,
                  date: date(credits.renewsOn),
                })
              : t('wait', { date: date(credits.renewsOn) }))}
        </p>
        {error && !pending && (
          <div className={styles.problem}>
            <AiProblem error={error} />
            {needsExample(error) && <Example />}
          </div>
        )}
      </div>
      <footer className={dialogStyles.footer}>
        <Button variant="secondary" onClick={onClose}>
          {t('cancel')}
        </Button>
        <Button type="submit" disabled={pending || !enough}>
          {t(pending ? 'asking' : 'ask', { count })}
        </Button>
      </footer>
    </form>
  );
}

function Example() {
  const t = useTranslations('images');
  return (
    <figure className={styles.example}>
      <div>
        {[1, 2].map((number) => (
          <Image
            key={number}
            src={`/examples/image-${number}.png`}
            alt=""
            width={200}
            height={200}
            unoptimized
          />
        ))}
      </div>
      <figcaption>{t('example')}</figcaption>
    </figure>
  );
}
