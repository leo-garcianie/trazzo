'use client';

import type { Me } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition } from 'react';
import { send } from '@/browser/api';
import { Avatar } from '@/components/avatar/avatar';
import { Button } from '@/components/button/button';
import { shrink } from '@/files/shrink';
import { FormStatus } from '../form-status';
import styles from '../settings.module.css';

/** Twice the biggest avatar, for screens with more dots. */
const SIDE = 256;

export function ProfilePhoto({
  profile: { id, fullName, photo },
}: {
  profile: Me['profile'];
}) {
  const t = useTranslations('profile');
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const change = useRef<HTMLButtonElement>(null);
  const [error, setError] = useState<'badPhoto' | 'failed' | null>(null);
  const [pending, start] = useTransition();

  const save = (file: File) =>
    start(async () => {
      const small = await shrink(file, SIDE, { square: true });
      if (!small) return setError('badPhoto');
      const image = await toBase64(small);
      const failed = await send('PUT', '/me/photo', { image });
      setError(failed === null ? null : 'failed');
      if (!failed) router.refresh();
    });
  const remove = () =>
    start(async () => {
      const failed = await send('DELETE', '/me/photo');
      setError(failed === null ? null : 'failed');
      if (failed) return;
      change.current?.focus();
      router.refresh();
    });

  return (
    <section aria-labelledby="photo" className={styles.section}>
      <h2 id="photo" className={styles.heading}>
        {t('photo')}
      </h2>
      <div className={styles.photo}>
        <Avatar id={id} name={fullName} size="large" />
        <input
          ref={input}
          type="file"
          accept="image/*"
          hidden
          onChange={({ target }) => {
            const file = target.files?.[0];
            // To be able to choose the same one again.
            target.value = '';
            if (file) save(file);
          }}
        />
        <Button
          ref={change}
          variant="secondary"
          disabled={pending}
          onClick={() => input.current?.click()}
        >
          {t(pending ? 'saving' : photo ? 'changePhoto' : 'choosePhoto')}
        </Button>
        {photo && !pending && (
          <Button variant="secondary" onClick={remove}>
            {t('removePhoto')}
          </Button>
        )}
      </div>
      <FormStatus error={!pending && error ? t(error) : null} done={null} />
    </section>
  );
}

async function toBase64(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''));
}
