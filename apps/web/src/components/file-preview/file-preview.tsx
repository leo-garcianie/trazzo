import type { FoundFile } from '@trazzo/contracts';
import { Suspense } from 'react';
import { SectionIcon } from '@/components/section-icon/section-icon';
import { getFileUrl } from '@/server/api';
import styles from './file-preview.module.css';

/** What a file looks like. Those that are not images get an icon. */
export function FilePreview({
  file,
  whole,
}: {
  file: FoundFile['file'];
  /** Without cutting it, to decide about it. */
  whole?: boolean;
}) {
  return (
    <span className={`${styles.preview} ${whole ? styles.whole : ''}`}>
      <SectionIcon name="files" size={24} />
      {file.mimeType.startsWith('image/') && <FileImage id={file.id} />}
    </span>
  );
}

/** Covers its box once its address arrives. Its name is always next to it. */
export function FileImage({ id }: { id: string }) {
  return (
    <Suspense>
      <LoadedImage id={id} />
    </Suspense>
  );
}

async function LoadedImage({ id }: { id: string }) {
  const url = await getFileUrl(id);
  if (!url) return null;
  // As a background, a file that is missing leaves the icon in sight.
  const backgroundImage = `url(${JSON.stringify(url)})`;
  return <span className={styles.image} style={{ backgroundImage }} />;
}
