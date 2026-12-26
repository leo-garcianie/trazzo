import { randomUUID } from 'node:crypto';
import { extname } from 'node:path';
import { plainText, type Locale } from '@trazzo/contracts';
import { sql, type Insertable } from 'kysely';
import type { Database, Tx } from '../database/schema.js';
import { inLocale, toContent, type Content, type Text } from './content.js';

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

/** An image that is already in Storage. */
export type StoredImage = {
  path: string;
  width: number;
  height: number;
  sizeBytes: number;
};
type Options = {
  ownerId: string;
  locale: Locale;
  content: Content;
  /** Null while there is none: the piece has a file less. */
  image: (name: string) => StoredImage | null;
  /** Of a demo. The others stay. */
  expires: boolean;
};

/**
 * Creates a workspace full of work. Everything is prepared first and saved
 * with one query per table, because someone is waiting. Needs the service
 * role.
 */
export async function fillWorkspace(
  tx: Tx,
  { ownerId, locale, content, image: findImage, expires }: Options,
) {
  const { owner, team, client, kits, projects, chat } = content;
  const say = (text: Text) => inLocale(text, locale);
  const who = (member: string) =>
    member === 'owner' ? ownerId : team[member].id;
  const now = Date.now();
  const ago = (days: number) => new Date(now - days * 86_400_000);
  const day = (days: number) => ago(-days).toISOString().slice(0, 10);

  await tx
    .insertInto('app.profiles')
    .values([
      {
        id: ownerId,
        full_name: owner.name,
        job_title: say(owner.job),
        locale,
      },
      ...Object.values(team).map(({ id, name, job }) => ({
        id,
        full_name: name,
        job_title: job && say(job),
      })),
    ])
    .onConflict((conflict) => conflict.doNothing())
    .execute();
  const workspace = await tx
    .insertInto('app.workspaces')
    .values({
      name: say(content.workspace),
      currency: content.currency,
      created_by: ownerId,
      demo_expires_at: expires ? sql<Date>`now() + interval '24 hours'` : null,
    })
    .returning(['id', 'currency', 'demo_expires_at'])
    .executeTakeFirstOrThrow();
  const { id: workspaceId, currency } = workspace;
  await tx
    .insertInto('app.memberships')
    .values([
      { workspace_id: workspaceId, profile_id: ownerId, role: 'owner' },
      ...Object.values(team).map(({ id }) => ({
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
  const addFile = (name: string, projectId: string | null, by: string) => {
    const image = findImage(name);
    if (!image) return null;
    const id = randomUUID();
    files.push({
      id,
      workspace_id: workspaceId,
      project_id: projectId,
      storage_path: image.path,
      name: name + extname(image.path),
      mime_type: image.path.endsWith('.jpg') ? 'image/jpeg' : 'image/png',
      size_bytes: image.sizeBytes,
      width: image.width,
      height: image.height,
      status: 'ready',
      uploaded_by: by,
    });
    return id;
  };

  const kitIds = new Map<string, string>();
  for (const [key, kit] of Object.entries(kits)) {
    const id = randomUUID();
    kitIds.set(key, id);
    add('app.brand_kits', {
      id,
      workspace_id: workspaceId,
      name: kit.name,
      logo_file_id: kit.logo ? addFile(kit.logo, null, ownerId) : null,
      colors: JSON.stringify(
        kit.colors.map(({ name, hex }) => ({ name: say(name), hex })),
      ),
      voice: say(kit.voice),
    });
  }

  const ids = projects.map(() => randomUUID());
  const shareLinkId = randomUUID();
  const clientId = randomUUID();
  add('app.share_links', {
    id: shareLinkId,
    project_id: ids[0],
    locale,
    created_by: ownerId,
  });
  add('app.clients', { id: clientId, share_link_id: shareLinkId, ...client });

  for (const [index, project] of projects.entries()) {
    const projectId = ids[index];
    const photo = project.photo && addFile(project.photo, null, ownerId);
    add('app.projects', {
      id: projectId,
      workspace_id: workspaceId,
      name: say(project.name),
      template: project.template,
      cover_file_id: photo || null,
      cover_key: photo ? null : project.cover.key,
      background_key: photo ? null : project.cover.background,
      lead_id: who(project.lead),
      due_on: day(project.dueIn),
      content_locale: locale,
      brand_kit_id: project.kit ? kitIds.get(project.kit) : null,
      requires_client_approval: project.forClient ?? false,
      created_by: ownerId,
      // The newest goes first in the list.
      created_at: ago(project.age ?? 31 + index),
      updated_at: ago(project.age ?? 31 + index),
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
      const author = who(piece.assignee ?? 'owner');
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
        created_by: ownerId,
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
          : { actor_kind: 'person' as const, actor_profile_id: ownerId };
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
        const fileId = addFile(asset.image, projectId, author);
        if (!fileId) continue;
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
          file_id: fileId,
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
    profile_id: ownerId,
    title: say(chat.question),
  });
  for (const [order, [role, text]] of (
    [
      ['user', chat.question],
      ['assistant', chat.answer],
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

  // A file may belong to a project, and a kit has a logo: the logos go first.
  const save = async (some: typeof files) => {
    if (some.length === 0) return;
    await tx.insertInto('app.files').values(some).execute();
  };
  await save(files.filter((file) => !file.project_id));
  for (const table of ORDER) {
    const values = rows[table] ?? [];
    if (values.length === 0) continue;
    await tx
      .insertInto(table)
      .values(values as never)
      .execute();
    if (table === 'app.projects') {
      await save(files.filter((file) => file.project_id));
    }
  }

  // What the owner finds in their notifications.
  await sql`
    insert into app.notifications (profile_id, event_id, kind, created_at)
    select ${ownerId}, id, 'review', created_at from app.activity_events
    where workspace_id = ${workspaceId}
      and actor_profile_id is distinct from ${ownerId}
      and (type = 'piece.moved' or (type = 'comment.created' and actor_kind = 'client'))
  `.execute(tx);
  return {
    workspaceId,
    projectId: ids[0],
    shareLinkId,
    expiresAt: workspace.demo_expires_at,
  };
}
