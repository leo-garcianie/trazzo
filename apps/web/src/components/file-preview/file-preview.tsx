import type { FoundFile } from '@trazzo/contracts';
import { Suspense } from 'react';
import { SectionIcon } from '@/components/section-icon/section-icon';
import { getFileUrl, getImageUrl } from '@/server/api';
import styles from './file-preview.module.css';

/** What a file looks like. Those that are not images get an icon. */
export function FilePreview({
  file,
  share,
  whole,
}: {
  file: FoundFile['file'];
  /** The link of a client, if that is how they see it. */
  share?: string;
  /** Without cutting it, to decide about it. */
  whole?: boolean;
}) {
  return (
    <span className={`${styles.preview} ${whole ? styles.whole : ''}`}>
      <SectionIcon name="files" size={24} />
      {file.mimeType.startsWith('image/') && (
        <FileImage id={file.id} share={share} />
      )}
    </span>
  );
}

/** Covers its box once its address arrives. Its name is always next to it. */
export function FileImage({ id, share }: { id: string; share?: string }) {
  return (
    <Suspense>
      <LoadedImage id={id} share={share} />
    </Suspense>
  );
}

async function LoadedImage({ id, share }: { id: string; share?: string }) {
  const url = await (share ? getFileUrl(id, share) : getImageUrl(id));
  if (!url) return null;
  // As a background, a file that is missing leaves the icon in sight.
  const backgroundImage = `url(${JSON.stringify(url)})`;
  return <span className={styles.image} style={{ backgroundImage }} />;
}
