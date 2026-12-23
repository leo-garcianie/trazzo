import type { Cover as CoverData } from '@trazzo/contracts';
import { FileImage } from '@/components/file-preview/file-preview';
import { Illustration } from './illustration';
import styles from './cover.module.css';

/** The cover of a project: fills its box, big on a card or small as an icon. */
export function Cover({
  cover,
  share,
}: {
  cover: CoverData;
  /** The link of a client, if that is how they see it. */
  share?: string;
}) {
  if (!('fileId' in cover)) return <Illustration illustration={cover} />;
  return (
    <span className={`${styles.cover} ${styles.oat}`}>
      <FileImage id={cover.fileId} share={share} />
    </span>
  );
}
