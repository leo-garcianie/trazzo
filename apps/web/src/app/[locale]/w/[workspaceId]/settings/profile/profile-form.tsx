'use client';

import { updateMeSchema, type Me } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { send } from '@/browser/api';
import { useSend } from '@/browser/use-send';
import { Button } from '@/components/button/button';
import { Select } from '@/components/select/select';
import { FormStatus } from '../form-status';
import styles from '../settings.module.css';

export function ProfileForm({
  profile,
  timezones,
}: {
  profile: Me['profile'];
  timezones: string[];
}) {
  const t = useTranslations('profile');
  const { run, pending, error } = useSend();
  const [saved, setSaved] = useState(false);
  return (
    <form
      className={styles.form}
      onChange={() => setSaved(false)}
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const changes = updateMeSchema.safeParse({
          fullName: form.get('fullName'),
          jobTitle: String(form.get('jobTitle')).trim() || null,
          timezone: form.get('timezone'),
        });
        run(
          () =>
            changes.success
              ? send('PATCH', '/me', changes.data)
              : Promise.resolve('invalid'),
          () => setSaved(true),
        );
      }}
    >
      <label className={styles.field}>
        {t('name')}
        <input
          name="fullName"
          defaultValue={profile.fullName}
          required
          pattern=".*\S.*"
          maxLength={120}
          autoComplete="name"
          className={styles.input}
        />
      </label>
      <label className={styles.field}>
        {t('job')}
        <input
          name="jobTitle"
          defaultValue={profile.jobTitle ?? ''}
          maxLength={120}
          autoComplete="organization-title"
          className={styles.input}
        />
      </label>
      <label className={styles.field}>
        {t('timezone')}
        <Select name="timezone" defaultValue={profile.timezone}>
          {timezones.map((timezone) => (
            <option key={timezone} value={timezone}>
              {timezone.replaceAll('_', ' ')}
            </option>
          ))}
        </Select>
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
