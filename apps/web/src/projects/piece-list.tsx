import type { Piece, Project } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Chip } from '@/components/chip/chip';
import { SectionIcon } from '@/components/section-icon/section-icon';
import { pieceHref } from './piece-href';
import { PIECE_TONES } from './piece-status';
import styles from './piece-list.module.css';

/** Pieces of several projects. */
export function PieceList({
  workspaceId,
  items,
}: {
  workspaceId: string;
  items: {
    piece: Pick<Piece, 'id' | 'title' | 'kind' | 'status'>;
    project: Pick<Project, 'id' | 'name'>;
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
      {items.map(({ piece, project, title, fact, excerpt }) => (
        <li key={piece.id} className={styles.item}>
          <span className={styles.icon}>
            <SectionIcon name={piece.kind} size={18} />
          </span>
          <span className={styles.text}>
            <Link
              href={pieceHref(workspaceId, project.id, piece.id)}
              className={styles.title}
            >
              {title ?? piece.title}
            </Link>
            <span className={styles.facts}>
              <span>{project.name}</span>
              {fact && <span>{fact}</span>}
            </span>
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
