import type { Piece } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { ListLink } from '@/components/list-link/list-link';
import { Chip } from '@/components/chip/chip';
import { SectionIcon } from '@/components/section-icon/section-icon';

import { PIECE_TONES } from './piece-status';
import styles from './piece-list.module.css';

/** Pieces, one under another. */
export function PieceList({
  items,
}: {
  items: {
    piece: Pick<Piece, 'id' | 'title' | 'kind' | 'status'>;
    href: string;
    /** If they are of several. */
    project?: string;
    title?: ReactNode;
    /** Next to the project. */
    fact?: ReactNode;
    /** A part of what it says. */
    excerpt?: ReactNode;
  }[];
}) {
  const t = useTranslations('piece');
  return (
    <ul className={styles.list}>
      {items.map(({ piece, href, project, title, fact, excerpt }) => (
        <li key={piece.id} className={styles.item}>
          <span className={styles.icon}>
            <SectionIcon name={piece.kind} size={18} />
          </span>
          <span className={styles.text}>
            <ListLink href={href} className={styles.title}>
              {title ?? piece.title}
            </ListLink>
            {(project || fact) && (
              <span className={styles.facts}>
                {project && <span>{project}</span>}
                {fact && <span>{fact}</span>}
              </span>
            )}
            {excerpt && <span className={styles.excerpt}>{excerpt}</span>}
          </span>
          <Chip tone={PIECE_TONES[piece.status]}>
            {t(`status.${piece.status}`)}
          </Chip>
        </li>
      ))}
    </ul>
  );
}
