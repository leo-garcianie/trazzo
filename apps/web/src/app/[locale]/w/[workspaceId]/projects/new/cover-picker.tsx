import {
  COVERS,
  illustrationSchema,
  type Illustration as Cover,
} from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Illustration } from '@/components/cover/illustration';
import styles from './cover-picker.module.css';

/** The ones of the templates are here, so the chosen one is always seen. */
const FIRST: Cover['key'][] = [
  ...(['stamp', 'megaphone', 'phone', 'sketch'] as const),
  ...(['cup', 'gift', 'branch'] as const),
];
const BACKGROUNDS = illustrationSchema.shape.background.options;

export function CoverPicker({
  cover,
  onChange,
}: {
  cover: Cover;
  onChange: (cover: Cover) => void;
}) {
  const t = useTranslations('cover');
  const [all, setAll] = useState(false);
  return (
    <div className={styles.picker}>
      <fieldset className={styles.group}>
        <legend className={styles.label}>{t('label')}</legend>
        <div className={styles.options}>
          {(all ? COVERS : FIRST).map((key) => (
            <label key={key} className={styles.cover}>
              <input
                type="radio"
                name="cover"
                checked={cover.key === key}
                onChange={() => onChange({ ...cover, key })}
                aria-label={t(`names.${key}`)}
                className={styles.radio}
              />
              <Illustration illustration={{ ...cover, key }} />
            </label>
          ))}
          {!all && (
            <button
              type="button"
              className={styles.all}
              onClick={() => setAll(true)}
            >
              {t('all', { count: COVERS.length })}
            </button>
          )}
        </div>
      </fieldset>
      <fieldset className={styles.group}>
        <legend className={styles.label}>{t('background')}</legend>
        <div className={styles.options}>
          {BACKGROUNDS.map((background) => (
            <label
              key={background}
              className={`${styles.background} ${styles[background]}`}
            >
              <input
                type="radio"
                name="background"
                checked={cover.background === background}
                onChange={() => onChange({ ...cover, background })}
                aria-label={t(`backgrounds.${background}`)}
                className={styles.radio}
              />
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
