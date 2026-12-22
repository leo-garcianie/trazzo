import { randomUUID } from 'node:crypto';
import { plainText, type Locale } from '@trazzo/contracts';
import { sql, type Insertable } from 'kysely';
import type { Database, Tx } from '../database/schema.js';
import {
  CHAT,
  CLIENT,
  imagePath,
  IMAGES,
  inLocale,
  KIT,
  PROJECTS,
  TEAM,
  toContent,
  VISITOR,
  WORKSPACE,
  type ImageName,
  type Member,
  type Text,
} from './content.js';

type Rows = {
  [Table in keyof Database]?: Insertable<Database[Table]>[];
};

// Whatever points to something goes after it.
const ORDER = [
  'app.brand_kits',
  'app.projects',
  'app.project_budgets',
  'app.pieces',
  'app.piece_costs',
  'app.documents',
  'app.document_versions',
  'app.assets',
  'app.asset_versions',
  'app.share_links',
  'app.clients',
  'app.comment_threads',
  'app.comments',
  'app.reviews',
  'app.activity_events',
  'app.ai_conversations',
  'app.ai_messages',
] as const;

/**
 * Creates a workspace full of work for a visitor. Everything is prepared
 * first and saved with one query per table, because someone is waiting.
 * Needs the service role.
 */
export async function fillDemo(tx: Tx, visitorId: string, locale: Locale) {
  const say = (text: Text) => inLocale(text, locale);
  const who = (member: Member) =>
    member === 'visitor' ? visitorId : TEAM[member].id;
  const now = Date.now();
  const ago = (days: number) => new Date(now - days * 86_400_000);
  const day = (days: number) => ago(-days).toISOString().slice(0, 10);

  await tx
    .insertInto('app.profiles')
    .values([
      {
        id: visitorId,
        full_name: VISITOR.name,
        job_title: say(VISITOR.job),
        locale,
      },
      ...Object.values(TEAM).map(({ id, name }) => ({ id, full_name: name })),
    ])
    .onConflict((conflict) => conflict.doNothing())
    .execute();
  const workspace = await tx
    .insertInto('app.workspaces')
    .values({
      name: say(WORKSPACE),
      created_by: visitorId,
      demo_expires_at: sql<Date>`now() + interval '24 hours'`,
    })
    .returning(['id', 'currency', 'demo_expires_at'])
    .executeTakeFirstOrThrow();
  const { id: workspaceId, currency } = workspace;
  await tx
    .insertInto('app.memberships')
    .values([
      { workspace_id: workspaceId, profile_id: visitorId, role: 'owner' },
      ...Object.values(TEAM).map(({ id }) => ({
        workspace_id: workspaceId,
        profile_id: id,
        role: 'editor' as const,
      })),
    ])
    .execute();
  await tx
    .insertInto('app.subscriptions')
    .values({ workspace_id: workspaceId, plan: 'team', seats: 6 })
    .execute();

  const rows: Rows = {};
  const add = <T extends keyof Database>(
    table: T,
    row: Insertable<Database[T]>,
  ) => {
    ((rows[table] ??= []) as Insertable<Database[T]>[]).push(row);
  };
  const files: Insertable<Database['app.files']>[] = [];
  const addFile = (image: ImageName, projectId: string | null, by: string) => {
    const { width, height, bytes } = IMAGES[image];
    const id = randomUUID();
    files.push({
      id,
      workspace_id: workspaceId,
      project_id: projectId,
      storage_path: imagePath(image, locale),
      name: `${image}.png`,
      mime_type: 'image/png',
      size_bytes: typeof bytes === 'number' ? bytes : bytes[locale],
      width,
      height,
      status: 'ready',
      uploaded_by: by,
    });
    return id;
  };

  const kitId = randomUUID();
  add('app.brand_kits', {
    id: kitId,
    workspace_id: workspaceId,
    name: KIT.name,
    logo_file_id: addFile(KIT.logo, null, visitorId),
    colors: JSON.stringify(
      KIT.colors.map(({ name, hex }) => ({ name: say(name), hex })),
    ),
    voice: say(KIT.voice),
  });

  const ids = PROJECTS.map(() => randomUUID());
  const shareLinkId = randomUUID();
  const clientId = randomUUID();
  add('app.share_links', {
    id: shareLinkId,
    project_id: ids[0],
    locale,
    created_by: visitorId,
  });
  add('app.clients', { id: clientId, share_link_id: shareLinkId, ...CLIENT });

  for (const [index, project] of PROJECTS.entries()) {
    const projectId = ids[index];
    add('app.projects', {
      id: projectId,
      workspace_id: workspaceId,
      name: say(project.name),
      template: project.template,
      cover_key: project.cover.key,
      background_key: project.cover.background,
      lead_id: who(project.lead),
      due_on: day(project.dueIn),
      content_locale: locale,
      brand_kit_id: index < 2 ? kitId : null,
      requires_client_approval: project.forClient ?? false,
      created_by: visitorId,
      // The newest goes first in the list.
      created_at: ago(31 + index),
      updated_at: ago(31 + index),
    });
    if (project.budget) {
      add('app.project_budgets', {
        project_id: projectId,
        amount_minor: project.budget,
        currency,
      });
    }

    for (const [position, piece] of project.pieces.entries()) {
      const pieceId = randomUUID();
      const author = who(piece.assignee ?? 'visitor');
      const finished =
        piece.status === 'approved' || piece.status === 'delivered';
      const started = Math.max(-(piece.startsIn ?? 0), 1);
      const closed = Math.max(-(piece.dueIn ?? 0), 0.2);
      const event = (type: string, daysAgo: number, data = {}) =>
        add('app.activity_events', {
          workspace_id: workspaceId,
          project_id: projectId,
          piece_id: pieceId,
          type,
          actor_kind: 'person',
          actor_profile_id: author,
          data,
          created_at: ago(daysAgo),
        });
      add('app.pieces', {
        id: pieceId,
        project_id: projectId,
        kind: piece.kind,
        title: say(piece.title),
        summary: piece.summary && say(piece.summary),
        status: piece.status,
        position: position + 1,
        assignee_id: piece.assignee ? who(piece.assignee) : null,
        starts_on: piece.startsIn === undefined ? null : day(piece.startsIn),
        due_on: piece.dueIn === undefined ? null : day(piece.dueIn),
        created_by: visitorId,
        delivered_at: piece.status === 'delivered' ? ago(closed) : null,
        // The home page shows first the project that moved last.
        updated_at: ago(closed + index),
      });
      event('piece.created', started);
      if (piece.cost) {
        add('app.piece_costs', {
          piece_id: pieceId,
          amount_minor: piece.cost,
          currency,
        });
      }

      // The client decides in their project; in the others, the visitor.
      const approve = (
        subject: { asset_version_id: string } | { document_version_id: string },
        assetId: string | null,
      ) => {
        const actor = project.forClient
          ? { actor_kind: 'client' as const, actor_client_id: clientId }
          : { actor_kind: 'person' as const, actor_profile_id: visitorId };
        add('app.reviews', {
          piece_id: pieceId,
          decision: 'approved',
          ...subject,
          ...actor,
          created_at: ago(closed),
        });
        add('app.activity_events', {
          workspace_id: workspaceId,
          project_id: projectId,
          piece_id: pieceId,
          type: 'review.approved',
          ...actor,
          data: { assetId },
          created_at: ago(closed),
        });
      };

      if (piece.kind === 'brief' || piece.kind === 'copy') {
        const content = toContent(piece.text ?? [], locale);
        add('app.documents', {
          piece_id: pieceId,
          content,
          search_text: plainText(content),
          updated_by: author,
          updated_at: ago(closed),
        });
        if (piece.status !== 'draft') {
          const versionId = randomUUID();
          add('app.document_versions', {
            id: versionId,
            piece_id: pieceId,
            number: 1,
            content,
            created_by: author,
            created_at: ago(closed),
          });
          if (finished) approve({ document_version_id: versionId }, null);
        }
      }
      for (const [order, asset] of (piece.assets ?? []).entries()) {
        const assetId = randomUUID();
        const versionId = randomUUID();
        const approved = finished || order < (piece.approved ?? 0);
        add('app.assets', {
          id: assetId,
          piece_id: pieceId,
          name: say(asset.name),
          format: asset.format,
          position: order,
          status: approved ? 'approved' : 'pending',
        });
        add('app.asset_versions', {
          id: versionId,
          asset_id: assetId,
          number: 1,
          file_id: addFile(asset.image, projectId, author),
          created_by: author,
          created_at: ago(closed),
        });
        event('asset.created', closed + 0.1, { assetId });
        if (approved) approve({ asset_version_id: versionId }, assetId);
      }
      if (piece.status === 'in_review') {
        event('piece.moved', 0.15, { from: 'draft', to: 'in_review' });
      }

      if (piece.comments) {
        const threadId = randomUUID();
        add('app.comment_threads', {
          id: threadId,
          piece_id: pieceId,
          visibility: piece.comments[0].shared ? 'shared' : 'internal',
          created_at: ago(0.1),
        });
        for (const [order, { from, body }] of piece.comments.entries()) {
          const actor =
            from === 'client'
              ? { actor_kind: 'client' as const, actor_client_id: clientId }
              : { actor_kind: 'person' as const, actor_profile_id: who(from) };
          const at = ago(0.1 - order * 0.02);
          add('app.comments', {
            thread_id: threadId,
            body: say(body),
            ...actor,
            created_at: at,
          });
          add('app.activity_events', {
            workspace_id: workspaceId,
            project_id: projectId,
            piece_id: pieceId,
            type: 'comment.created',
            ...actor,
            data: { threadId },
            created_at: at,
          });
        }
      }
    }
  }

  const conversationId = randomUUID();
  add('app.ai_conversations', {
    id: conversationId,
    project_id: ids[0],
    profile_id: visitorId,
    title: say(CHAT.question),
  });
  for (const [order, [role, text]] of (
    [
      ['user', CHAT.question],
      ['assistant', CHAT.answer],
    ] as const
  ).entries()) {
    add('app.ai_messages', {
      conversation_id: conversationId,
      role,
      content: say(text),
      created_at: ago(0.05 - order * 0.001),
    });
  }

  // The history is read in the order it was written.
  const when = (event: { created_at?: unknown }) =>
    (event.created_at as Date).getTime();
  rows['app.activity_events']?.sort((a, b) => when(a) - when(b));

  // A file may belong to a project, and a kit has a logo: the logo goes first.
  const [logo, ...images] = files;
  await tx.insertInto('app.files').values(logo).execute();
  for (const table of ORDER) {
    const values = rows[table] ?? [];
    await tx
      .insertInto(table)
      .values(values as never)
      .execute();
    if (table === 'app.projects') {
      await tx.insertInto('app.files').values(images).execute();
    }
  }

  // What the visitor finds in their notifications.
  await sql`
    insert into app.notifications (profile_id, event_id, kind, created_at)
    select ${visitorId}, id, 'review', created_at from app.activity_events
    where workspace_id = ${workspaceId}
      and actor_profile_id is distinct from ${visitorId}
      and (type = 'piece.moved' or (type = 'comment.created' and actor_kind = 'client'))
  `.execute(tx);
  return {
    workspaceId,
    projectId: ids[0],
    shareLinkId,
    expiresAt: workspace.demo_expires_at!,
  };
}
