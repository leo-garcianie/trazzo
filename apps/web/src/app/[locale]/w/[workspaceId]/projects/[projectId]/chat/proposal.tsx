import type { ProposedPiece } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useId, useState, useTransition } from 'react';
import { send } from '@/browser/api';
import { Button } from '@/components/button/button';
import styles from './chat.module.css';

/** Pieces for the board, if the person says so. */
export function Proposal({
  messageId,
  pieces,
  projectId,
  projectHref,
  canAdd,
}: {
  messageId: string;
  pieces: ProposedPiece[];
  projectId: string;
  projectHref: string;
  canAdd: boolean;
}) {
  const t = useTranslations();
  const title = useId();
  const [without, setWithout] = useState<number[]>([]);
  const [result, setResult] = useState<
    'added' | 'addedBefore' | 'notAdded' | null
  >(null);
  const [pending, start] = useTransition();
  const chosen = pieces.filter((_, index) => !without.includes(index));
  const done = result === 'added' || result === 'addedBefore';

  const add = () =>
    start(async () => {
      const error = await send(
        'POST',
        `/projects/${projectId}/pieces`,
        { pieces: chosen, aiMessageId: messageId },
        // Twice the same proposal does not make the pieces twice.
        { 'idempotency-key': messageId },
      );
      setResult(
        error === null
          ? 'added'
          : error === 'request.key_reused'
            ? 'addedBefore'
            : 'notAdded',
      );
    });

  return (
    <section aria-labelledby={title} className={styles.proposal}>
      <h3 id={title}>{t('ai.proposal', { count: pieces.length })}</h3>
      <ul>
        {pieces.map((piece, index) => (
          <li key={index}>
            <label className={styles.piece}>
              <input
                type="checkbox"
                checked={!without.includes(index)}
                disabled={!canAdd || done || pending}
                onChange={() =>
                  setWithout((now) =>
                    now.includes(index)
                      ? now.filter((one) => one !== index)
                      : [...now, index],
                  )
                }
              />
              <span>
                {piece.title}
                <small>
                  {t(`piece.kind.${piece.kind}`)}
                  {piece.summary && `. ${piece.summary}`}
                </small>
              </span>
            </label>
          </li>
        ))}
      </ul>
      {canAdd && !done && (
        <Button disabled={pending || chosen.length === 0} onClick={add}>
          {t('ai.add', { count: chosen.length })}
        </Button>
      )}
      {result && !pending && (
        <p role={done ? 'status' : 'alert'}>
          {t(`ai.${result}`)}{' '}
          {done && <Link href={projectHref}>{t('ai.toBoard')}</Link>}
        </p>
      )}
    </section>
  );
}
