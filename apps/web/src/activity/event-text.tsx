import type { ActivityEntry, Notification } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

const strong = (text: ReactNode) => <strong>{text}</strong>;

/** Who did what: "**Julia** aprobó **Textos de la landing**". */
export function EventText({
  entry: { type, data, target, project, piece, ...entry },
  reason,
}: {
  entry: ActivityEntry;
  /** Why someone was told. */
  reason?: Notification['kind'];
}) {
  const t = useTranslations('events');
  const roles = useTranslations('roles');
  const status = useTranslations('piece.status');
  const values = {
    strong,
    actor: useActorName()(entry.actor),
    target: target?.fullName ?? t('someone'),
    project: project?.name ?? '',
    piece: piece?.title ?? '',
    name: String(data.to),
    // Only one of the two is there, and only in some of them.
    role: isKey(data.to, ['owner', 'editor', 'viewer']) ? roles(data.to) : '',
    status: isKey(data.to, ['draft', 'in_review', 'approved', 'delivered'])
      ? status(data.to)
      : '',
    part: data.assetId ? 'file' : 'all',
  };
  if (reason === 'mention') return t.rich('mention', values);
  if (reason === 'assignment') return t.rich('assignment', values);
  const known = TYPES.find((known) => known === type);
  return t.rich(known ?? 'other', values);
}

/** The ones of activity/record.ts, in the API. */
const TYPES = [
  'workspace.created',
  'workspace.renamed',
  'member.joined',
  'member.left',
  'member.removed',
  'member.role_changed',
  'project.created',
  'project.updated',
  'project.archived',
  'project.restored',
  'project.deleted',
  'piece.created',
  'piece.updated',
  'piece.moved',
  'piece.deleted',
  'piece.restored',
  'document.updated',
  'asset.created',
  'asset.version_added',
  'asset.deleted',
  'share_link.created',
  'share_link.revoked',
  'comment.created',
  'review.approved',
  'review.changes_requested',
] as const;

const isKey = <T extends string>(value: unknown, keys: T[]): value is T =>
  keys.includes(value as T);

export function useActorName() {
  const t = useTranslations('events');
  return ({ kind, fullName }: ActivityEntry['actor']) => {
    if (kind === 'ai') return t('ai');
    return kind === 'system' ? 'Trazzo' : (fullName ?? t('someone'));
  };
}
