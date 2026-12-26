'use client';

import type { Workspace } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { send } from '@/browser/api';
import { useSend } from '@/browser/use-send';
import { Button } from '@/components/button/button';
import { FormStatus } from '../form-status';
import styles from '../settings.module.css';

export function WorkspaceForm({ workspace }: { workspace: Workspace }) {
  const t = useTranslations('workspaceSettings');
  const { run, pending, error } = useSend();
  const [saved, setSaved] = useState(false);
  return (
    <form
      className={styles.form}
      onChange={() => setSaved(false)}
      onSubmit={(event) => {
        event.preventDefault();
        const name = new FormData(event.currentTarget).get('name');
        run(
          () => send('PATCH', `/workspaces/${workspace.id}`, { name }),
          () => setSaved(true),
        );
      }}
    >
      <label className={styles.field}>
        {t('name')}
        <input
          name="name"
          defaultValue={workspace.name}
          required
          pattern=".*\S.*"
          maxLength={80}
          autoComplete="off"
          className={styles.input}
        />
      </label>
      <Button type="submit" disabled={pending}>
        {t(pending ? 'saving' : 'save')}
      </Button>
      <FormStatus
        error={error && t('failed')}
        done={saved ? t('saved') : null}
      />
    </form>
  );
}
