import type { Locale, MemberRole } from '@trazzo/contracts';
import type { Generated, Transaction } from 'kysely';

// Only the tables and columns the code uses. Each module adds its own; the
// e2e tests run the real migrations, so a wrong name fails there.
export interface Database {
  'app.profiles': {
    id: string;
    full_name: string;
    job_title: string | null;
    locale: Generated<Locale>;
    timezone: Generated<string>;
    deleted_at: Date | null;
  };
  'app.workspaces': {
    id: Generated<string>;
    name: string;
    currency: Generated<string>;
    created_at: Generated<Date>;
  };
  'app.memberships': {
    workspace_id: string;
    profile_id: string;
    role: MemberRole;
    created_at: Generated<Date>;
  };
  'app.invitations': {
    id: Generated<string>;
    workspace_id: string;
    email: string;
    role: MemberRole;
    token_hash: string;
    invited_by: string;
    expires_at: Generated<Date>;
    accepted_at: Date | null;
    revoked_at: Date | null;
    created_at: Generated<Date>;
  };
  'app.activity_events': {
    id: Generated<string>;
    workspace_id: string;
    type: string;
    actor_kind: 'person' | 'client' | 'ai' | 'system';
    actor_profile_id: string | null;
    data: Record<string, unknown>;
  };
  'app.comment_threads': { id: Generated<string>; piece_id: string };
  'app.comments': {
    thread_id: string;
    body: string;
    actor_profile_id: string | null;
    created_at: Generated<Date>;
    deleted_at: Date | null;
  };
  'app.reviews': {
    piece_id: string;
    decision: 'approved' | 'changes_requested';
    actor_profile_id: string | null;
    created_at: Generated<Date>;
  };
  'app.ai_conversations': {
    id: Generated<string>;
    profile_id: string;
    title: Generated<string>;
    created_at: Generated<Date>;
  };
  'app.ai_messages': {
    conversation_id: string;
    role: 'user' | 'assistant';
    content: Generated<string>;
    created_at: Generated<Date>;
  };
  'app.idempotency_keys': {
    profile_id: string;
    key: string;
    request: string;
    response: object | null;
    created_at: Generated<Date>;
  };
  'app.subscriptions': {
    workspace_id: string;
    plan: Generated<'free' | 'team'>;
  };
}

export type Tx = Transaction<Database>;
