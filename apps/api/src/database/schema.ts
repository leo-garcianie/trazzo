import type {
  AiMessage,
  AssetStatus,
  BrandColor,
  Illustration,
  DocumentContent,
  Locale,
  MemberRole,
  PieceKind,
  PieceStatus,
  Plan,
  ProjectTemplate,
  ProposedPiece,
} from '@trazzo/contracts';
import type {
  ColumnType,
  Generated,
  JSONColumnType,
  Transaction,
} from 'kysely';

// Only the tables and columns the code uses. Each module adds its own; the
// e2e tests run the real migrations, so a wrong name fails there.
export interface Database {
  'app.profiles': {
    id: string;
    full_name: string;
    job_title: string | null;
    avatar_path: string | null;
    locale: Generated<Locale>;
    timezone: Generated<string>;
    deleted_at: Date | null;
  };
  'app.workspaces': {
    id: Generated<string>;
    name: string;
    currency: Generated<string>;
    demo_expires_at: Date | null;
    created_by: string;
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
    id: Generated<number>;
    workspace_id: string;
    project_id: string | null;
    piece_id: string | null;
    type: string;
    actor_kind: 'person' | 'client' | 'ai' | 'system';
    actor_profile_id: string | null;
    actor_client_id: string | null;
    data: Record<string, unknown>;
    created_at: Generated<Date>;
  };
  'app.projects': {
    id: Generated<string>;
    workspace_id: string;
    name: string;
    template: ProjectTemplate;
    cover_key: Illustration['key'] | null;
    background_key: Illustration['background'] | null;
    cover_file_id: string | null;
    lead_id: string | null;
    due_on: string | null;
    content_locale: Locale;
    brand_kit_id: string | null;
    requires_client_approval: Generated<boolean>;
    created_by: string;
    created_at: Generated<Date>;
    updated_at: Generated<Date>;
    archived_at: Date | null;
    deleted_at: Date | null;
  };
  'app.project_budgets': {
    project_id: string;
    amount_minor: number;
    currency: string;
  };
  'app.pieces': {
    id: Generated<string>;
    project_id: string;
    kind: PieceKind;
    title: string;
    summary: Generated<string>;
    status: Generated<PieceStatus>;
    position: number;
    assignee_id: string | null;
    starts_on: string | null;
    due_on: string | null;
    made_with_ai: Generated<boolean>;
    revision: Generated<number>;
    created_by: string;
    updated_at: Generated<Date>;
    delivered_at: Date | null;
    deleted_at: Date | null;
  };
  'app.piece_costs': {
    piece_id: string;
    amount_minor: number;
    currency: string;
  };
  'app.documents': {
    piece_id: string;
    content: JSONColumnType<DocumentContent, DocumentContent, DocumentContent>;
    search_text: Generated<string>;
    revision: Generated<number>;
    updated_by: string;
    updated_at: Generated<Date>;
    editing_by: string | null;
    editing_until: Date | null;
  };
  'app.document_versions': {
    id: Generated<string>;
    piece_id: string;
    number: number;
    content: JSONColumnType<DocumentContent, DocumentContent, DocumentContent>;
    restored_from: string | null;
    created_by: string;
    created_at: Generated<Date>;
  };
  'app.assets': {
    id: Generated<string>;
    piece_id: string;
    name: string;
    format: string | null;
    position: Generated<number>;
    status: Generated<AssetStatus>;
    created_at: Generated<Date>;
  };
  'app.asset_versions': {
    id: Generated<string>;
    asset_id: string;
    number: number;
    file_id: string;
    created_by: string;
    created_at: Generated<Date>;
  };
  'app.files': {
    id: Generated<string>;
    workspace_id: string;
    project_id: string | null;
    storage_path: string;
    name: string;
    mime_type: string;
    size_bytes: number;
    width: number | null;
    height: number | null;
    status: Generated<'uploading' | 'ready' | 'failed'>;
    ai_request_id: string | null;
    uploaded_by: string;
    created_at: Generated<Date>;
  };
  'app.deleted_files': { storage_path: string };
  'app.comment_threads': {
    id: Generated<string>;
    piece_id: string;
    asset_version_id: string | null;
    anchor: Generated<'general' | 'point' | 'text'>;
    // Decimals arrive as text, to keep every digit.
    point_x: ColumnType<string | null, number | undefined, never>;
    point_y: ColumnType<string | null, number | undefined, never>;
    quoted_text: string | null;
    visibility: Generated<'internal' | 'shared'>;
    resolved_at: Date | null;
    resolved_by: string | null;
    created_at: Generated<Date>;
    text_start: number | null;
    text_end: number | null;
  };
  'app.comments': {
    id: Generated<string>;
    thread_id: string;
    body: string;
    actor_kind: 'person' | 'client';
    actor_profile_id: string | null;
    actor_client_id: string | null;
    created_at: Generated<Date>;
    edited_at: Date | null;
    deleted_at: Date | null;
  };
  'app.comment_mentions': { comment_id: string; profile_id: string };
  'app.notifications': {
    id: Generated<string>;
    profile_id: string;
    event_id: number;
    kind: 'mention' | 'assignment' | 'review' | 'reply';
    read_at: Date | null;
    created_at: Generated<Date>;
  };
  'app.share_links': {
    id: Generated<string>;
    project_id: string;
    locale: Generated<Locale>;
    expires_at: ColumnType<
      Date | null,
      string | null | undefined,
      string | null
    >;
    revoked_at: Date | null;
    created_by: string;
    created_at: Generated<Date>;
  };
  'app.clients': {
    id: Generated<string>;
    share_link_id: string;
    name: string;
    email: string;
  };
  'app.reviews': {
    id: Generated<string>;
    piece_id: string;
    asset_version_id: string | null;
    document_version_id: string | null;
    actor_kind: 'person' | 'client';
    superseded_at: Date | null;
    decision: 'approved' | 'changes_requested';
    comment_id: string | null;
    actor_profile_id: string | null;
    actor_client_id: string | null;
    created_at: Generated<Date>;
  };
  'app.ai_conversations': {
    id: Generated<string>;
    project_id: string;
    profile_id: string;
    title: Generated<string>;
    created_at: Generated<Date>;
    updated_at: Generated<Date>;
  };
  'app.ai_requests': {
    id: Generated<string>;
    workspace_id: string;
    project_id: string | null;
    profile_id: string;
    kind: 'chat' | 'text' | 'image';
    status: 'queued' | 'running' | 'done' | 'partial' | 'failed';
    input: Record<string, unknown>;
    // What was reserved, until it finishes. Decimals arrive as text.
    cost_usd: ColumnType<string, number, number>;
    error: string | null;
    created_at: Generated<Date>;
    started_at: Date | null;
    finished_at: Date | null;
  };
  'app.ai_daily_spend': { day: string; spent_usd: Generated<string> };
  'app.ai_messages': {
    id: Generated<string>;
    conversation_id: string;
    ai_request_id: string | null;
    status: Generated<AiMessage['status']>;
    sources: JSONColumnType<AiMessage['sources'], string | undefined, string>;
    proposal: JSONColumnType<
      ProposedPiece[] | null,
      string | null | undefined,
      string | null
    >;
    role: 'user' | 'assistant';
    content: Generated<string>;
    created_at: Generated<Date>;
  };
  'app.brand_kits': {
    id: Generated<string>;
    workspace_id: string;
    name: string;
    logo_file_id: string | null;
    colors: JSONColumnType<BrandColor[], string | undefined, string>;
    voice: Generated<string>;
    updated_at: Generated<Date>;
  };
  'app.credit_entries': {
    id: Generated<number>;
    workspace_id: string;
    period_start: string;
    kind: 'grant' | 'usage' | 'refund';
    amount: number;
    ai_request_id: string | null;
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
    plan: Generated<Plan>;
    status: Generated<'active' | 'past_due' | 'canceled'>;
    stripe_customer_id: string | null;
    stripe_subscription_id: string | null;
    current_period_start: Generated<string>;
    current_period_end: Generated<string>;
    cancel_at_period_end: Generated<boolean>;
    seats: Generated<number>;
    updated_at: Generated<Date>;
  };
  'app.stripe_events': {
    id: string;
    type: string;
    processed_at: Generated<Date>;
  };
  'app.stripe_cancellations': {
    stripe_subscription_id: string;
    created_at: Generated<Date>;
  };
}

export type Tx = Transaction<Database>;
