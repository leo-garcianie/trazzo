import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Icon } from '@/components/icon/icon';
import { pieceHref } from '@/projects/piece-href';
import {
  getDocument,
  getPiece,
  getProject,
  getVersion,
  getVersions,
  getWorkspace,
} from '@/server/api';
import { RestoreVersion } from './restore-version';
import { VersionList } from './version-list';
import { VersionText } from './version-text';
import styles from './versions.module.css';

type Props =
  PageProps<'/[locale]/w/[workspaceId]/projects/[projectId]/pieces/[pieceId]/versions'>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { title } = await getPiece((await params).pieceId);
  const t = await getTranslations('versions');
  return { title: t('pageTitle', { title }) };
}

export default async function VersionsPage({ params, searchParams }: Props) {
  const { workspaceId, projectId, pieceId } = await params;
  const { version: chosen } = await searchParams;
  const [{ profile, workspace }, project, piece, document, versions] =
    await Promise.all([
      getWorkspace(workspaceId),
      getProject(projectId),
      getPiece(pieceId),
      getDocument(pieceId),
      getVersions(pieceId),
    ]);
  if (project.workspaceId !== workspaceId || piece.projectId !== projectId)
    notFound();
  const t = await getTranslations('versions');
  const index = chosen ? versions.findIndex(({ id }) => id === chosen) : 0;
  if (chosen && index < 0) notFound();
  const [version, before] = await Promise.all(
    versions.slice(index, index + 2).map(({ id }) => getVersion(id)),
  );
  // Someone may have written after the last one, and not finished yet.
  const isUpToDate = versions[0]?.createdAt >= document.updatedAt;
  const isCurrent = isUpToDate && index === 0;
  const canRestore =
    workspace.role !== 'viewer' &&
    project.state === 'active' &&
    piece.status !== 'delivered' &&
    !isCurrent;
  const href = pieceHref(workspaceId, projectId, pieceId);
  const { versions: messages } = await getMessages();
  return (
    <div className={styles.page}>
      <Link href={href} className={styles.back}>
        <Icon name="back" />
        {t('back')}
      </Link>
      <div>
        <h1 className={styles.title}>{piece.title}</h1>
        <p className={styles.muted}>{t('title')}</p>
      </div>
      {version ? (
        <div className={styles.body}>
          <VersionText
            version={version}
            before={before}
            timezone={profile.timezone}
          >
            {canRestore && (
              <NextIntlClientProvider messages={{ versions: messages }}>
                <RestoreVersion
                  id={version.id}
                  number={version.number}
                  next={versions[0].number + (isUpToDate ? 1 : 2)}
                  isApproved={piece.status === 'approved'}
                  href={href}
                />
              </NextIntlClientProvider>
            )}
          </VersionText>
          <VersionList
            versions={versions}
            chosen={version.id}
            isUpToDate={isUpToDate}
            href={`${href}/versions`}
            timezone={profile.timezone}
          />
        </div>
      ) : (
        <p className={styles.muted}>{t('none')}</p>
      )}
    </div>
  );
}
