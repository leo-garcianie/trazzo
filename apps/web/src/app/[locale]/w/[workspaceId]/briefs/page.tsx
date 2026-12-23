import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { pieceHref } from '@/projects/piece-href';
import { PieceList } from '@/projects/piece-list';
import { getBriefs, getWorkspace } from '@/server/api';
import { Empty, ListPage } from '../_shell/list-page';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('briefs');
  return { title: t('title') };
}

/** The ones of every project, the last one written first. */
export default async function BriefsPage({
  params,
}: PageProps<'/[locale]/w/[workspaceId]/briefs'>) {
  const { workspaceId } = await params;
  const [{ profile }, briefs] = await Promise.all([
    getWorkspace(workspaceId),
    getBriefs(workspaceId),
  ]);
  const t = await getTranslations('briefs');
  const format = await getFormatter();
  return (
    <ListPage title={t('title')} intro={t('intro')}>
      {briefs.length === 0 ? (
        <Empty>{t('empty')}</Empty>
      ) : (
        <PieceList
          items={briefs.map(({ piece, project, excerpt, updatedAt }) => ({
            piece,
            href: pieceHref(workspaceId, project.id, piece.id),
            project: project.name,
            excerpt,
            fact: t('updated', {
              date: format.dateTime(new Date(updatedAt), {
                day: 'numeric',
                month: 'short',
                timeZone: profile.timezone,
              }),
            }),
          }))}
        />
      )}
    </ListPage>
  );
}
