import { NEW_BRAND_COLOR, type BrandColor } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useRef } from 'react';
import { Button } from '@/components/button/button';
import dialogStyles from '@/components/dialog/dialog.module.css';
import styles from './brand-kits.module.css';

const MOST = 12;

export function ColorsField({
  colors,
  onChange,
}: {
  colors: BrandColor[];
  onChange: (colors: BrandColor[]) => void;
}) {
  const t = useTranslations('brandKits');
  const add = useRef<HTMLButtonElement>(null);
  const change = (index: number, changes: Partial<BrandColor>) =>
    onChange(
      colors.map((color, at) =>
        at === index ? { ...color, ...changes } : color,
      ),
    );
  return (
    <fieldset className={styles.fieldset}>
      <legend className={styles.label}>{t('colors')}</legend>
      <p className={styles.hint}>{t('colorsHint')}</p>
      {colors.map(({ name, hex }, index) => (
        <div key={index} className={styles.colorRow}>
          <input
            type="color"
            value={hex.toLowerCase()}
            aria-label={t('colorNumber', { number: index + 1 })}
            onChange={(event) => change(index, { hex: event.target.value })}
            className={styles.picker}
          />
          <input
            value={name}
            required
            pattern=".*\S.*"
            maxLength={40}
            aria-label={t('colorName', { number: index + 1 })}
            placeholder={t('colorExample')}
            onChange={(event) => change(index, { name: event.target.value })}
            className={dialogStyles.input}
          />
          <Button
            variant="secondary"
            aria-label={t('removeColor', { number: index + 1 })}
            onClick={() => {
              onChange(colors.filter((_, at) => at !== index));
              add.current?.focus();
            }}
          >
            {t('remove')}
          </Button>
        </div>
      ))}
      <Button
        ref={add}
        variant="secondary"
        aria-disabled={colors.length >= MOST}
        onClick={() => {
          if (colors.length < MOST)
            onChange([...colors, { name: '', hex: NEW_BRAND_COLOR }]);
        }}
      >
        {t('addColor')}
      </Button>
    </fieldset>
  );
}
