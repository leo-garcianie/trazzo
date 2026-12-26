import {
  COVERS,
  illustrationSchema,
  TEMPLATE_COVERS,
  type Illustration as Drawing,
} from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Illustration } from '@/components/cover/illustration';
import { OwnCover, type ChosenCover } from './own-cover';
import styles from './cover-picker.module.css';

/** The ones of the templates are here, so the chosen one is always seen. */
const FIRST: Drawing['key'][] = [
  ...(['stamp', 'megaphone', 'phone', 'sketch'] as const),
  ...(['cup', 'gift', 'branch'] as const),
];
const BLANK = TEMPLATE_COVERS.blank;
const BACKGROUNDS = illustrationSchema.shape.background.options;

export function CoverPicker({
  cover,
  onChange,
}: {
  cover: ChosenCover;
  onChange: (cover: ChosenCover) => void;
}) {
  const t = useTranslations('cover');
  // With an own photo, none of them is the chosen one, nor its background.
  const chosen = 'key' in cover ? cover : null;
  const { key: current, background: shade } = chosen ?? BLANK;
  const [all, setAll] = useState(!FIRST.includes(current));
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
                checked={chosen?.key === key}
                onChange={() => onChange({ key, background: shade })}
                aria-label={t(`names.${key}`)}
                className={styles.radio}
              />
              <Illustration illustration={{ key, background: shade }} />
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
      <OwnCover cover={cover} onChange={onChange} />
      {chosen && (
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
                  checked={chosen.background === background}
                  onChange={() => onChange({ key: current, background })}
                  aria-label={t(`backgrounds.${background}`)}
                  className={styles.radio}
                />
              </label>
            ))}
          </div>
        </fieldset>
      )}
    </div>
  );
}
