import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { Button } from '@/components/button/button';
import { whatIsWrong } from '@/files/pick-file';
import styles from './brand-kits.module.css';

export type Logo = { name: string; file?: File };

export function LogoField({
  logo,
  onChange,
}: {
  logo: Logo | null;
  onChange: (logo: Logo | null) => void;
}) {
  const t = useTranslations('brandKits');
  const input = useRef<HTMLInputElement>(null);
  const choose = useRef<HTMLButtonElement>(null);
  const [isWrong, setIsWrong] = useState(false);
  return (
    <fieldset className={styles.fieldset}>
      <legend className={styles.label}>{t('logo')}</legend>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={({ target }) => {
          const file = target.files?.[0];
          // To be able to choose the same one again.
          target.value = '';
          if (!file) return;
          const isImage = file.type.startsWith('image/') && !whatIsWrong(file);
          setIsWrong(!isImage);
          if (isImage) onChange({ name: file.name, file });
        }}
      />
      {logo && <p className={styles.chosen}>{logo.name}</p>}
      <div className={styles.colorRow}>
        <Button
          ref={choose}
          variant="secondary"
          onClick={() => input.current?.click()}
        >
          {t(logo ? 'changeLogo' : 'chooseLogo')}
        </Button>
        {logo && (
          <Button
            variant="secondary"
            onClick={() => {
              onChange(null);
              choose.current?.focus();
            }}
          >
            {t('removeLogo')}
          </Button>
        )}
      </div>
      {isWrong && (
        <p role="alert" className={styles.wrong}>
          {t('badLogo')}
        </p>
      )}
    </fieldset>
  );
}
