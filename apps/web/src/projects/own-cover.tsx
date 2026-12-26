import type { Cover } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { upload } from '@/browser/upload';
import { shrink } from '@/files/shrink';
import styles from './cover-picker.module.css';

/** A photo that is not uploaded until they save. */
export type NewPhoto = { photo: File; preview: string };
export type ChosenCover = Cover | NewPhoto;

/** Enough for the biggest place where a cover is seen. */
const SIDE = 1200;

export function OwnCover({
  cover,
  onChange,
}: {
  cover: ChosenCover;
  onChange: (cover: NewPhoto) => void;
}) {
  const t = useTranslations('cover');
  const input = useRef<HTMLInputElement>(null);
  const [isWrong, setIsWrong] = useState(false);
  const address =
    'photo' in cover
      ? cover.preview
      : 'fileId' in cover
        ? `/files/${cover.fileId}`
        : null;

  async function choose(file: File) {
    const photo = await shrink(file, SIDE);
    setIsWrong(!photo);
    if (photo) onChange({ photo, preview: URL.createObjectURL(photo) });
  }

  return (
    <div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={({ target }) => {
          const file = target.files?.[0];
          // To be able to choose the same one again.
          target.value = '';
          if (file) void choose(file);
        }}
      />
      <div className={styles.options}>
        {address && (
          <span
            role="img"
            aria-label={t('photo')}
            className={styles.photo}
            style={{ backgroundImage: `url(${JSON.stringify(address)})` }}
          />
        )}
        <button
          type="button"
          className={styles.all}
          onClick={() => input.current?.click()}
        >
          {t(address ? 'changePhoto' : 'choosePhoto')}
        </button>
      </div>
      {isWrong && (
        <p role="alert" className={styles.wrong}>
          {t('badPhoto')}
        </p>
      )}
    </div>
  );
}

/** What the API keeps. Null if the photo could not be uploaded. */
export async function uploadCover(
  cover: ChosenCover,
  workspaceId: string,
): Promise<Cover | null> {
  if (!('photo' in cover)) return cover;
  const { data } = await upload(cover.photo, { workspaceId }, () => {});
  return data && { fileId: data.id };
}
