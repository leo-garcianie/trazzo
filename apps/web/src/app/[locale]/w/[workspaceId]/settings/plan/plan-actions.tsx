'use client';

import { stripePageSchema, type WorkspacePlan } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { ask, send } from '@/browser/api';
import { loadPage } from '@/browser/load-page';
import { useSend } from '@/browser/use-send';
import { Button } from '@/components/button/button';
import { ConfirmDialog } from '@/components/dialog/confirm-dialog';
import styles from '../settings.module.css';
import planStyles from './plan.module.css';

/** Stripe asks for the card, and says when the plan changes. */
export function PlanActions({
  workspaceId,
  plan: { plan, ending, hasReceipts },
}: {
  workspaceId: string;
  plan: WorkspacePlan;
}) {
  const t = useTranslations('plan');
  const router = useRouter();
  const { run, pending, error } = useSend();
  const [leaving, setLeaving] = useState(false);
  const downgrade = useRef<HTMLButtonElement>(null);
  const path = `/workspaces/${workspaceId}/plan`;
  const go = (page: 'checkout' | 'portal') =>
    run(async () => {
      const answer = await ask('POST', `${path}/${page}`, stripePageSchema);
      if (answer.data) loadPage(answer.data.url);
      return answer.error;
    });
  return (
    <>
      <div className={planStyles.actions}>
        {plan === 'free' && (
          <Button disabled={pending} onClick={() => go('checkout')}>
            {t('upgrade')}
          </Button>
        )}
        {plan === 'team' && ending && (
          <Button
            disabled={pending}
            onClick={() => run(() => send('POST', `${path}/resume`))}
          >
            {t('resume')}
          </Button>
        )}
        {hasReceipts && (
          <Button
            variant="secondary"
            disabled={pending}
            onClick={() => go('portal')}
          >
            {t('receipts')}
          </Button>
        )}
        {plan === 'team' && !ending && (
          <Button
            ref={downgrade}
            variant="secondary"
            disabled={pending}
            onClick={() => setLeaving(true)}
          >
            {t('downgrade')}
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className={styles.error}>
          {t(error === 'billing.unavailable' ? 'unavailable' : 'failed')}
        </p>
      )}
      {plan === 'free' && <p className={planStyles.note}>{t('testCard')}</p>}
      {leaving && (
        <ConfirmDialog
          title={t('downgradeTitle')}
          text={t('downgradeText')}
          labels={{
            cancel: t('cancel'),
            confirm: t('downgrade'),
            pending: t('saving'),
            failed: t('failed'),
          }}
          run={() => send('POST', `${path}/downgrade`)}
          onDone={() => router.refresh()}
          onClose={() => {
            setLeaving(false);
            downgrade.current?.focus();
          }}
        />
      )}
    </>
  );
}
