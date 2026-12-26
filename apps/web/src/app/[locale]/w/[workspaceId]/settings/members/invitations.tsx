'use client';

import {
  inviteSchema,
  memberRoleSchema,
  sentInvitationSchema,
  type Members,
} from '@trazzo/contracts';
import { useFormatter, useTranslations } from 'next-intl';
import { useState } from 'react';
import { ask, send } from '@/browser/api';
import { useSend } from '@/browser/use-send';
import { Button } from '@/components/button/button';
import { Select } from '@/components/select/select';
import settings from '../settings.module.css';
import { InvitationLink } from './invitation-link';
import styles from './members.module.css';

type Invitation = Members['invitations'][number] & { isExpired: boolean };

/** There are no emails: whoever invites sends the link. */
export function Invitations({
  workspaceId,
  invitations,
  timezone,
}: {
  workspaceId: string;
  invitations: Invitation[];
  timezone: string;
}) {
  const t = useTranslations('members');
  const roles = useTranslations('roles');
  const format = useFormatter();
  const { run, pending, error } = useSend();
  // Only known when it is made: to see it later, another one is made.
  const [sent, setSent] = useState<{ email: string; token: string }>();

  const create = async (path: string, body?: object) => {
    const { data, error } = await ask('POST', path, sentInvitationSchema, body);
    if (data) setSent(data);
    return error;
  };

  return (
    <section aria-labelledby="invite" className={settings.section}>
      <h2 id="invite" className={settings.heading}>
        {t('invite')}
      </h2>
      <p className={settings.text}>{t('inviteText')}</p>
      <form
        className={styles.invite}
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const invitation = inviteSchema.safeParse(
            Object.fromEntries(new FormData(form)),
          );
          run(
            () =>
              invitation.success
                ? create(
                    `/workspaces/${workspaceId}/invitations`,
                    invitation.data,
                  )
                : Promise.resolve('invalid'),
            () => form.reset(),
          );
        }}
      >
        <label className={settings.field}>
          {t('email')}
          <input
            type="email"
            name="email"
            required
            maxLength={254}
            autoComplete="off"
            className={settings.input}
          />
        </label>
        <label className={settings.field}>
          {t('role')}
          <Select name="role" defaultValue="editor">
            {memberRoleSchema.options.map((role) => (
              <option key={role} value={role}>
                {roles(role)}
              </option>
            ))}
          </Select>
        </label>
        <Button type="submit" disabled={pending}>
          {t('createLink')}
        </Button>
      </form>
      {error && (
        <p role="alert" className={settings.error}>
          {t(ERRORS[error] ?? 'failed')}
        </p>
      )}
      {sent && <InvitationLink key={sent.token} {...sent} />}
      {invitations.length > 0 && (
        <>
          <h3 className={styles.pending}>{t('pending')}</h3>
          <ul className={styles.list}>
            {invitations.map(({ id, email, role, expiresAt, isExpired }) => (
              <li key={id} className={styles.row}>
                <div className={styles.person}>
                  <p className={styles.name}>{email}</p>
                  <p className={styles.fact}>
                    {roles(role)}{' '}
                    <span>
                      {t(isExpired ? 'expired' : 'expires', {
                        date: format.dateTime(new Date(expiresAt), {
                          day: 'numeric',
                          month: 'short',
                          timeZone: timezone,
                        }),
                      })}
                    </span>
                  </p>
                </div>
                <div className={styles.actions}>
                  <Button
                    variant="secondary"
                    disabled={pending}
                    aria-label={t('newLinkFor', { email })}
                    onClick={() =>
                      run(() => create(`/invitations/${id}/resend`))
                    }
                  >
                    {t('newLink')}
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={pending}
                    aria-label={t('revokeFor', { email })}
                    onClick={() =>
                      run(
                        () => send('DELETE', `/invitations/${id}`),
                        // Its link does not work any more.
                        () => sent?.email === email && setSent(undefined),
                      )
                    }
                  >
                    {t('revoke')}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

const ERRORS: Record<string, 'noRoom' | 'alreadyPending' | 'wrongEmail'> = {
  'plan.people_limit': 'noRoom',
  'invitation.already_pending': 'alreadyPending',
  invalid: 'wrongEmail',
};
