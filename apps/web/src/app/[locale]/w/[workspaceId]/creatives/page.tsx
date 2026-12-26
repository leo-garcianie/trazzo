import type { Creative } from '@trazzo/contracts';
import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { ListLink } from '@/components/list-link/list-link';
import { Chip } from '@/components/chip/chip';
import { FilePreview } from '@/components/file-preview/file-preview';
import { pieceHref } from '@/projects/piece-href';
import { ASSET_TONES } from '@/projects/piece-status';
import { getCreatives, getWorkspace } from '@/server/api';
import { Empty, ListPage } from '../_shell/list-page';
import styles from './page.module.css';

/** The ones that uploading gives: files/pick-file.ts. */
const FORMATS = ['Feed', 'Story', 'Banner'];

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('creatives');
  return { title: t('title') };
}

/** The ones of every project, the newest first. */
export default async function CreativesPage({
  params,
  searchParams,
}: PageProps<'/[locale]/w/[workspaceId]/creatives'>) {
  const { workspaceId } = await params;
  const { format: asked, cursor } = await searchParams;
  const format = FORMATS.find((format) => format === asked);
  const [, { items, nextCursor }] = await Promise.all([
    getWorkspace(workspaceId),
    getCreatives(workspaceId, {
      format,
      cursor: typeof cursor === 'string' ? cursor : undefined,
    }),
  ]);
  const t = await getTranslations('creatives');
  const href = (query: Record<string, string | undefined>) => ({
    pathname: `/w/${workspaceId}/creatives`,
    query: Object.fromEntries(
      Object.entries(query).filter(([, value]) => value),
    ),
  });
  return (
    <ListPage title={t('title')} intro={t('intro')}>
      <nav aria-label={t('formats')} className={styles.formats}>
        {[undefined, ...FORMATS].map((option) => (
          <Link
            key={option ?? ''}
            href={href({ format: option })}
            aria-current={option === format ? 'true' : undefined}
            className={styles.format}
          >
            {option ?? t('all')}
          </Link>
        ))}
      </nav>
      {items.length === 0 ? (
        <Empty>{t(format ? 'noneOfFormat' : 'empty')}</Empty>
      ) : (
        <ul className={styles.list}>
          {items.map((creative) => (
            <Card
              key={creative.asset.id}
              workspaceId={workspaceId}
              creative={creative}
            />
          ))}
        </ul>
      )}
      {(cursor || nextCursor) && (
        <nav aria-label={t('pages')} className={styles.pages}>
          {cursor && <Link href={href({ format })}>{t('newest')}</Link>}
          {nextCursor && (
            <Link href={href({ format, cursor: nextCursor })}>
              {t('older')}
            </Link>
          )}
        </nav>
      )}
    </ListPage>
  );
}

function Card({
  workspaceId,
  creative: { asset, piece, project },
}: {
  workspaceId: string;
  creative: Creative;
}) {
  const t = useTranslations('review');
  const { id, name, format, status, versions } = asset;
  const [{ file }] = versions;
  const home = pieceHref(workspaceId, project.id, piece.id);
  return (
    <li className={styles.card}>
      <FilePreview file={file} whole />
      <h2 className={styles.name}>
        <ListLink href={`${home}/assets/${id}`}>{name}</ListLink>
      </h2>
      <p className={styles.where}>{project.name}</p>
      <p className={styles.facts}>
        <Chip tone={ASSET_TONES[status]}>{t(`status.${status}`)}</Chip>
        {format && <span>{format}</span>}
      </p>
    </li>
  );
}
