import type { Editor } from '@tiptap/core';
import {
  rewriteToneSchema,
  rewrittenSchema,
  type RewriteTone,
} from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useRef, useState, useTransition } from 'react';
import { needsExample, toAiError, type AiError } from '@/ai/ai-error';
import { AiProblem } from '@/ai/ai-problem';
import { ask } from '@/browser/api';
import { Button } from '@/components/button/button';
import { Dialog } from '@/components/dialog/dialog';
import dialogStyles from '@/components/dialog/dialog.module.css';
import { applyVersion, type Range } from './rewrite';
import styles from './rewrite.module.css';

/** Other ways to say a fragment. Nothing changes until they choose one. */
export function RewriteDialog({
  editor,
  pieceId,
  range,
  onClose,
}: {
  editor: Editor;
  pieceId: string;
  range: Range;
  onClose: () => void;
}) {
  const t = useTranslations('rewrite');
  const dialog = useRef<HTMLDialogElement>(null);
  const [tone, setTone] = useState<RewriteTone | null>(null);
  const [versions, setVersions] = useState<string[]>([]);
  const [chosen, setChosen] = useState<string | null>(null);
  const [error, setError] = useState<AiError | null>(null);
  const [pending, start] = useTransition();

  const rewrite = (tone: RewriteTone) =>
    start(async () => {
      setTone(tone);
      const { data, ...problem } = await ask(
        'POST',
        `/pieces/${pieceId}/rewrite`,
        rewrittenSchema,
        { text: range.text, tone },
      );
      setError(data ? null : toAiError(problem.error!, problem.details));
      setVersions(data?.options ?? []);
      setChosen(data?.options[0] ?? null);
    });
  function use(how: 'replace' | 'insert') {
    // Closing gives the focus to the button, and writing goes on in the text.
    dialog.current?.close();
    applyVersion(editor, range, chosen!, how);
  }

  return (
    <Dialog ref={dialog} title={t('title')} onClose={onClose}>
      <div className={styles.body}>
        <blockquote className={styles.fragment}>{range.text}</blockquote>
        <div role="group" aria-label={t('tone')} className={styles.tones}>
          {rewriteToneSchema.options.map((option) => (
            <Button
              key={option}
              variant="secondary"
              aria-pressed={option === tone}
              disabled={pending}
              onClick={() => rewrite(option)}
            >
              {t(`tones.${option}`)}
            </Button>
          ))}
        </div>
        <p role="status" className={styles.note}>
          {pending
            ? t('writing')
            : versions.length > 0
              ? t('choose')
              : t('cost')}
        </p>
        {!pending && versions.length > 0 && (
          <fieldset className={styles.versions}>
            <legend className="visually-hidden">{t('versions')}</legend>
            {versions.map((version, index) => (
              <label key={index} className={styles.version}>
                <input
                  type="radio"
                  name="version"
                  checked={version === chosen}
                  onChange={() => setChosen(version)}
                />
                {version}
              </label>
            ))}
          </fieldset>
        )}
        {error && !pending && <AiProblem error={error} />}
        {error && !pending && needsExample(error) && (
          <section aria-labelledby="rewrite-example" className={styles.example}>
            <h3 id="rewrite-example">{t('example.title')}</h3>
            <p className={styles.fragment}>{t('example.before')}</p>
            <p>{t('example.after')}</p>
          </section>
        )}
      </div>
      <footer className={dialogStyles.footer}>
        <Button variant="secondary" onClick={() => dialog.current?.close()}>
          {t('cancel')}
        </Button>
        <Button
          variant="secondary"
          disabled={!chosen || pending}
          onClick={() => use('insert')}
        >
          {t('insert')}
        </Button>
        <Button disabled={!chosen || pending} onClick={() => use('replace')}>
          {t('replace')}
        </Button>
      </footer>
    </Dialog>
  );
}
