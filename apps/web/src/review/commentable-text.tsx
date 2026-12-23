'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/button/button';
import { useTarget, type Fragment } from './target';
import { readSelection } from './read-selection';
import styles from './comments.module.css';

/** A text to read, where selecting a part offers to comment on it. */
export function CommentableText({
  plain,
  children,
}: {
  /** The same text without format. */
  plain: string;
  children: ReactNode;
}) {
  const t = useTranslations('comments');
  const { choose } = useTarget();
  const root = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<
    (Fragment & { top: number; left: number }) | null
  >(null);

  useEffect(() => {
    const read = () => {
      const now = root.current && readSelection(root.current, plain);
      if (!now) return setSelected(null);
      const { box, start, quote } = now;
      const { top, left } = root.current!.getBoundingClientRect();
      setSelected({
        start,
        quote,
        top: box.bottom - top,
        left: Math.max(0, box.left - left),
      });
    };
    document.addEventListener('selectionchange', read);
    return () => document.removeEventListener('selectionchange', read);
  }, [plain]);

  return (
    <div ref={root} className={styles.commentable}>
      {children}
      {selected && (
        <div
          className={styles.offer}
          style={{
            top: selected.top,
            left: `min(${selected.left}px, 100% - 13rem)`,
          }}
          // Pressing it must not lose the selection first.
          onMouseDown={(event) => event.preventDefault()}
        >
          <Button
            onClick={() => {
              const { start, quote } = selected;
              choose({ anchor: { type: 'text', start, quote }, ready: true });
              document.getSelection()?.removeAllRanges();
            }}
          >
            {t('commentFragment')}
          </Button>
        </div>
      )}
    </div>
  );
}
