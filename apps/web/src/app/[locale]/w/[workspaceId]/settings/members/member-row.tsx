'use client';

import {
  memberRoleSchema,
  type Member,
  type MemberRole,
} from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useOptimistic, useRef, useState } from 'react';
import { send } from '@/browser/api';
import { useSend } from '@/browser/use-send';
import { Avatar } from '@/components/avatar/avatar';
import { Button } from '@/components/button/button';
import { ConfirmDialog } from '@/components/dialog/confirm-dialog';
import { Select } from '@/components/select/select';
import styles from './members.module.css';

export function MemberRow({
  workspaceId,
  member: { profileId, fullName, jobTitle, role: current },
  isMe,
  canChange,
}: {
  workspaceId: string;
  member: Member;
  isMe: boolean;
  canChange: boolean;
}) {
  const t = useTranslations('members');
  const roles = useTranslations('roles');
  const { run, pending, error } = useSend();
  const [role, showRole] = useOptimistic(current);
  const [removing, setRemoving] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const path = `/workspaces/${workspaceId}/members/${profileId}`;
  const change = (role: MemberRole) =>
    run(() => {
      showRole(role);
      return send('PATCH', path, { role });
    });
  return (
    <li className={styles.row}>
      <Avatar id={profileId} name={fullName} />
      <div className={styles.person}>
        <p className={styles.name}>
          {fullName} {isMe && <span className={styles.me}>{t('me')}</span>}
        </p>
        {jobTitle && <p className={styles.fact}>{jobTitle}</p>}
      </div>
      {/* Nobody takes the role from themselves: they could not get it back. */}
      {canChange && !isMe ? (
        <div className={styles.actions}>
          <Select
            aria-label={t('roleOf', { name: fullName })}
            value={role}
            disabled={pending}
            onChange={(event) =>
              change(memberRoleSchema.parse(event.target.value))
            }
          >
            {memberRoleSchema.options.map((option) => (
              <option key={option} value={option}>
                {roles(option)}
              </option>
            ))}
          </Select>
          <Button
            ref={button}
            variant="secondary"
            aria-label={t('removeName', { name: fullName })}
            onClick={() => setRemoving(true)}
          >
            {t('remove')}
          </Button>
        </div>
      ) : (
        <span className={styles.fact}>{roles(current)}</span>
      )}
      {error && (
        <p role="alert" className={styles.error}>
          {t('failed')}
        </p>
      )}
      {removing && (
        <ConfirmDialog
          title={t('removeTitle', { name: fullName })}
          text={t('removeText')}
          labels={{
            cancel: t('cancel'),
            confirm: t('remove'),
            pending: t('removing'),
            failed: t('failed'),
          }}
          run={() => send('DELETE', path)}
          onDone={() => run(() => Promise.resolve(null))}
          onClose={() => {
            setRemoving(false);
            button.current?.focus();
          }}
        />
      )}
    </li>
  );
}
