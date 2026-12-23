import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Chip } from '@/components/chip/chip';
import { FilePreview } from '@/components/file-preview/file-preview';
import { Icon } from '@/components/icon/icon';
import { ASSET_TONES } from '@/projects/piece-status';
import { AssetReview } from '@/review/asset-review';
import styles from '@/review/asset.module.css';
import { getSharedPiece, getSharedProject } from '@/server/shared-api';

type Props =
  PageProps<'/[locale]/r/[shareToken]/pieces/[pieceId]/assets/[assetId]'>;

async function getAsset(params: Props['params']) {
  const { shareToken, pieceId, assetId } = await params;
  const detail = await getSharedPiece(shareToken, pieceId);
  const asset = detail.assets.find(({ id }) => id === assetId);
  if (!asset) notFound();
  return { ...detail, asset };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await getAsset(params)).asset.name };
}

export default async function ClientAssetPage({ params, searchParams }: Props) {
  const { shareToken, pieceId } = await params;
  const { version: wanted } = await searchParams;
  const [{ archived }, { piece, asset, threads }] = await Promise.all([
    getSharedProject(shareToken),
    getAsset(params),
  ]);
  const { name, format, status, versions } = asset;
  const version = wanted
    ? versions.find(({ id }) => id === wanted)
    : versions[0];
  if (!version) notFound();
  const { file } = version;
  const src = `/r/${shareToken}/files/${file.id}`;
  const t = await getTranslations();
  return (
    <main className={styles.page}>
      <Link href={`/r/${shareToken}/pieces/${pieceId}`} className={styles.back}>
        <Icon name="back" />
        {piece.title}
      </Link>
      <header className={styles.header}>
        <h1 className={styles.title}>{name}</h1>
        <Chip tone={ASSET_TONES[status]}>{t(`review.status.${status}`)}</Chip>
        {format && <span className={styles.muted}>{format}</span>}
        <a href={src} target="_blank" className={styles.link}>
          {t('asset.open')}
        </a>
      </header>
      <AssetReview
        pieceId={pieceId}
        name={name}
        version={version}
        src={src}
        preview={<FilePreview file={file} share={shareToken} whole />}
        threads={threads}
        me={null}
        canComment={!archived}
        canReview={
          !archived &&
          piece.status === 'in_review' &&
          status === 'pending' &&
          version === versions[0]
        }
        canResolve={false}
        clientCloses={false}
      />
    </main>
  );
}
