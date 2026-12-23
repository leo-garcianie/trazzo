'use client';

import { acceptedInvitationSchema } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { z } from 'zod';
import { ask } from '@/browser/api';
import { loadPage } from '@/browser/load-page';
import { Button } from '@/components/button/button';
import styles from '../../login/page.module.css';

const whoSchema = z.object({
  workspaceName: z.string(),
  invitedBy: z.string(),
});

export function AcceptInvitation({ token }: { token: string }) {
  const t = useTranslations('invitation');
  const [problem, setProblem] = useState<string>();
  const [pending, start] = useTransition();
  const accept = () =>
    start(async () => {
      const { data, error, details } = await ask(
        'POST',
        '/invitations/accept',
        acceptedInvitationSchema,
        { token },
      );
      if (data) return loadPage(`/w/${data.workspaceId}`);
      const who = whoSchema.safeParse(details);
      const reason = who.success ? REASONS[error] : undefined;
      if (who.success && reason) setProblem(t(reason, who.data));
      else setProblem(t(error === 'resource.not_found' ? 'gone' : 'failed'));
    });
  return (
    <div className={styles.accept}>
      {problem && !pending && (
        <p role="alert" className={styles.error}>
          {problem}
        </p>
      )}
      <Button size="large" wide disabled={pending} onClick={accept}>
        {t('join')}
      </Button>
    </div>
  );
}

const REASONS: Record<
  string,
  'wrongEmail' | 'expired' | 'revoked' | 'used' | undefined
> = {
  'invitation.wrong_email': 'wrongEmail',
  'invitation.expired': 'expired',
  'invitation.revoked': 'revoked',
  'invitation.used': 'used',
};
