import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations } from 'next-intl/server';
import { getMembersAndInvitations, getWorkspace } from '@/server/api';
import styles from '../settings.module.css';
import { Invitations } from './invitations';
import { MemberRow } from './member-row';
import memberStyles from './members.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('settings');
  return { title: t('members') };
}

const ROLES = ['owner', 'editor', 'viewer'] as const;

export default async function MembersPage({
  params,
}: PageProps<'/[locale]/w/[workspaceId]/settings/members'>) {
  const { workspaceId } = await params;
  const [{ profile, workspace }, { members, invitations }] = await Promise.all([
    getWorkspace(workspaceId),
    getMembersAndInvitations(workspaceId),
  ]);
  const t = await getTranslations();
  const { members: messages, roles } = await getMessages();
  const isOwner = workspace.role === 'owner';
  const now = new Date().toISOString();
  return (
    <NextIntlClientProvider messages={{ members: messages, roles }}>
      <div className={styles.sections}>
        <section aria-labelledby="people">
          <h2 id="people" className={styles.heading}>
            {t('members.people', { count: members.length })}
          </h2>
          <ul className={memberStyles.list}>
            {members.map((member) => (
              <MemberRow
                key={member.profileId}
                workspaceId={workspaceId}
                member={member}
                isMe={member.profileId === profile.id}
                canChange={isOwner}
              />
            ))}
          </ul>
        </section>
        {isOwner && (
          <Invitations
            workspaceId={workspaceId}
            timezone={profile.timezone}
            invitations={invitations.map((invitation) => ({
              ...invitation,
              isExpired: invitation.expiresAt < now,
            }))}
          />
        )}
        <section aria-labelledby="roles">
          <h2 id="roles" className={styles.heading}>
            {t('members.roles')}
          </h2>
          <dl className={memberStyles.roles}>
            {ROLES.map((role) => (
              <div key={role}>
                <dt>{t(`roles.${role}`)}</dt>
                <dd>{t(`members.can.${role}`)}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </NextIntlClientProvider>
  );
}
