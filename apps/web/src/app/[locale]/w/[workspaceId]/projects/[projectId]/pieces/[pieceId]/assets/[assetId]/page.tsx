import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Chip } from '@/components/chip/chip';
import { FilePreview } from '@/components/file-preview/file-preview';
import { Icon } from '@/components/icon/icon';
import { pieceHref } from '@/projects/piece-href';
import { ASSET_TONES } from '@/projects/piece-status';
import {
  getAssets,
  getPiece,
  getProject,
  getThreads,
  getWorkspace,
} from '@/server/api';
import { Comments } from '../../_comments/comments';
import { TargetProvider } from '../../_comments/target';
import { isAlive } from '../../_comments/threads';
import { ReviewActions } from '../../_review/review-actions';
import { LiveAsset } from './live-asset';
import { PointableImage } from './pointable-image';
import styles from './asset.module.css';

type Props =
  PageProps<'/[locale]/w/[workspaceId]/projects/[projectId]/pieces/[pieceId]/assets/[assetId]'>;

async function getAsset(params: Props['params']) {
  const { pieceId, assetId } = await params;
  const asset = (await getAssets(pieceId)).find(({ id }) => id === assetId);
  if (!asset) notFound();
  return asset;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await getAsset(params)).name };
}

export default async function AssetPage({ params, searchParams }: Props) {
  const { workspaceId, projectId, pieceId, assetId } = await params;
  const { version: wanted } = await searchParams;
  const [{ profile, workspace }, project, piece, asset, threads] =
    await Promise.all([
      getWorkspace(workspaceId),
      getProject(projectId),
      getPiece(pieceId),
      getAsset(params),
      getThreads(pieceId),
    ]);
  if (project.workspaceId !== workspaceId || piece.projectId !== projectId)
    notFound();
  const { name, format, status, versions } = asset;
  const version = wanted
    ? versions.find(({ id }) => id === wanted)
    : versions[0];
  if (!version) notFound();
  const { file } = version;
  const isImage = file.mimeType.startsWith('image/');
  const isActive = project.state === 'active';
  const canEdit = workspace.role !== 'viewer' && isActive;
  const about = threads.filter(
    ({ anchor }) =>
      anchor.type === 'point' && anchor.assetVersionId === version.id,
  );
  const pins = about
    .filter((thread) => isAlive(thread) && !thread.resolvedAt)
    .flatMap(({ id, anchor }, index) =>
      anchor.type === 'point'
        ? [{ id, number: index + 1, x: anchor.x, y: anchor.y }]
        : [],
    );
  const href = pieceHref(workspaceId, projectId, pieceId);
  const t = await getTranslations('asset');
  const texts = await getMessages();
  return (
    <div className={styles.page}>
      <Link href={href} className={styles.back}>
        <Icon name="back" />
        {piece.title}
      </Link>
      <header className={styles.header}>
        <h1 className={styles.title}>{name}</h1>
        <Chip tone={ASSET_TONES[status]}>{texts.review.status[status]}</Chip>
        {format && <span className={styles.muted}>{format}</span>}
        <a href={`/files/${file.id}`} target="_blank" className={styles.link}>
          {t('open')}
        </a>
      </header>
      {versions.length > 1 && (
        <nav aria-label={t('versions')} className={styles.versions}>
          {versions.map(({ id, number }) => (
            <Link
              key={id}
              href={`${href}/assets/${assetId}?version=${id}`}
              aria-current={id === version.id ? 'true' : undefined}
              scroll={false}
              className={styles.version}
            >
              {t('version', { number })}
            </Link>
          ))}
        </nav>
      )}
      <NextIntlClientProvider
        messages={{
          asset: texts.asset,
          comments: texts.comments,
          review: texts.review,
        }}
      >
        <LiveAsset pieceId={pieceId} projectId={projectId} />
        {/* What they were pointing at was in another version. */}
        <TargetProvider key={version.id}>
          <div className={styles.body}>
            <div className={styles.work}>
              {isImage ? (
                <>
                  <PointableImage
                    name={name}
                    file={file}
                    versionId={version.id}
                    pins={pins}
                    canComment={isActive}
                  />
                  {isActive && (
                    <p id="point-help" className={styles.muted}>
                      {t('help')}
                    </p>
                  )}
                </>
              ) : (
                <FilePreview file={file} whole />
              )}
              <ReviewActions
                pieceId={pieceId}
                name={name}
                subject={{ assetVersionId: version.id }}
                canReview={
                  canEdit &&
                  piece.status === 'in_review' &&
                  status === 'pending' &&
                  version.id === versions[0].id
                }
                clientCloses={project.requiresClientApproval}
              />
            </div>
            <Comments
              pieceId={pieceId}
              threads={about}
              pins={Object.fromEntries(
                pins.map(({ id, number }) => [id, number]),
              )}
              me={profile.id}
              timezone={profile.timezone}
              canComment={isActive}
              canResolve={canEdit}
            />
          </div>
        </TargetProvider>
      </NextIntlClientProvider>
    </div>
  );
}
