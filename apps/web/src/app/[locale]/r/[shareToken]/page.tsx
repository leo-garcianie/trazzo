import type { SharedPiece } from '@trazzo/contracts';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Cover } from '@/components/cover/cover';
import { PieceList } from '@/projects/piece-list';
import { useDueDate } from '@/projects/use-due-date';
import { useTranslations } from 'next-intl';
import { getSharedProject } from '@/server/shared-api';
import styles from './page.module.css';

type Props = PageProps<'/[locale]/r/[shareToken]'>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await getSharedProject((await params).shareToken)).name };
}

export default async function ClientPage({ params, searchParams }: Props) {
  const { shareToken } = await params;
  const { sent } = await searchParams;
  const project = await getSharedProject(shareToken);
  const { name, cover, dueOn, archived, pieces } = project;
  const t = await getTranslations('client');
  const waiting = pieces.filter(({ status }) => status === 'in_review');
  const ready = pieces.filter(({ status }) => status !== 'in_review');
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <span className={styles.cover}>
          <Cover cover={cover} share={shareToken} />
        </span>
        <div>
          <h1 className={styles.title}>{name}</h1>
          {dueOn && <DueOn day={dueOn} />}
        </div>
      </header>
      {sent === 'changes' && (
        <p role="status" className={styles.notice}>
          {t('changesSent')}
        </p>
      )}
      {archived && <p className={styles.notice}>{t('archived')}</p>}
      <Pieces
        id="waiting"
        title={t('waiting', { count: waiting.length })}
        pieces={waiting}
        empty={t('nothingWaiting')}
        shareToken={shareToken}
      />
      {ready.length > 0 && (
        <Pieces
          id="ready"
          title={t('ready')}
          pieces={ready}
          shareToken={shareToken}
        />
      )}
    </main>
  );
}

function DueOn({ day }: { day: string }) {
  const t = useTranslations('project');
  // The year is always clear: nobody knows here which day it is for them.
  return (
    <p className={styles.due}>{t('due', { date: useDueDate('')(day) })}</p>
  );
}

function Pieces({
  id,
  title,
  pieces,
  empty,
  shareToken,
}: {
  id: string;
  title: string;
  pieces: SharedPiece[];
  empty?: string;
  shareToken: string;
}) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className={styles.heading}>
        {title}
      </h2>
      {pieces.length === 0 ? (
        <p className={styles.none}>{empty}</p>
      ) : (
        <PieceList
          items={pieces.map((piece) => ({
            piece,
            href: `/r/${shareToken}/pieces/${piece.id}`,
            excerpt: piece.summary,
          }))}
        />
      )}
    </section>
  );
}
