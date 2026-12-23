'use client';

import { workspaceSchema } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { ask } from '@/browser/api';
import { loadPage } from '@/browser/load-page';
import { Button } from '@/components/button/button';
import styles from './create-workspace.module.css';

export function CreateWorkspace() {
  const t = useTranslations('createWorkspace');
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        const name = new FormData(event.currentTarget).get('name');
        start(async () => {
          const { data } = await ask('POST', '/workspaces', workspaceSchema, {
            name,
          });
          setFailed(!data);
          if (data) loadPage(`/w/${data.id}`);
        });
      }}
    >
      <input
        name="name"
        aria-label={t('name')}
        placeholder={t('name')}
        required
        pattern=".*\S.*"
        maxLength={80}
        autoComplete="off"
        className={styles.input}
      />
      <Button type="submit" variant="secondary" disabled={pending}>
        {t(pending ? 'creating' : 'create')}
      </Button>
      {failed && !pending && (
        <p role="alert" className={styles.error}>
          {t('failed')}
        </p>
      )}
    </form>
  );
}
