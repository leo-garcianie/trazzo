import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations } from 'next-intl/server';
import { getPlan, getUsage, getWorkspace } from '@/server/api';
import { todayIn } from '@/projects/project-status';
import styles from '../settings.module.css';
import { CreditEntries } from './credit-entries';
import { PlanActions } from './plan-actions';
import { PlanSummary } from './plan-summary';
import { UsageMeters } from './usage-meters';
import { WaitForPayment } from './wait-for-payment';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('settings');
  return { title: t('plan') };
}

export default async function PlanPage({
  params,
  searchParams,
}: PageProps<'/[locale]/w/[workspaceId]/settings/plan'>) {
  const { workspaceId } = await params;
  const { checkout, cursor } = await searchParams;
  const { profile, workspace } = await getWorkspace(workspaceId);
  const t = await getTranslations('plan');
  if (workspace.role === 'viewer')
    return <p className={styles.text}>{t('notForViewers')}</p>;

  const isOwner = workspace.role === 'owner';
  const [usage, plan] = await Promise.all([
    getUsage(workspaceId),
    isOwner ? getPlan(workspaceId) : null,
  ]);
  const { plan: messages } = await getMessages();
  const today = todayIn(profile.timezone);
  return (
    <NextIntlClientProvider messages={{ plan: messages }}>
      <div className={styles.sections}>
        {plan && (
          <section aria-labelledby="plan" className={styles.section}>
            {/* The page of Stripe comes back before the plan changes. */}
            {checkout === 'done' && plan.plan === 'free' && <WaitForPayment />}
            <PlanSummary plan={plan} today={today} />
            {workspace.demoExpiresAt ? (
              <p className={styles.text}>{t('demo')}</p>
            ) : (
              <PlanActions workspaceId={workspaceId} plan={plan} />
            )}
          </section>
        )}
        <UsageMeters usage={usage} today={today} />
        {isOwner && (
          <CreditEntries
            workspaceId={workspaceId}
            timezone={profile.timezone}
            cursor={typeof cursor === 'string' ? cursor : undefined}
          />
        )}
      </div>
    </NextIntlClientProvider>
  );
}
