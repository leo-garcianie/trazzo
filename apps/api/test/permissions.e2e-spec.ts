import type { PGlite } from '@electric-sql/pglite';
import type { Identity } from './../src/database/database.service.js';
import { actAs, createDatabase } from './database.js';

const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

// Two workspaces with the same content. Studio is ours; Other belongs to
// someone else. Ids in Other are the Studio ones plus 100.
const OWNER = id(1);
const EDITOR = id(2);
const VIEWER = id(3);
const STRANGER = id(101);
const STUDIO = id(10);
const PROJECT = id(20);
const LINK = id(25);
const CLIENT = id(26);
const COLLEAGUE = id(27); // someone else who opened the same link
const DRAFT = id(30); // creative, draft
const IN_REVIEW = id(31); // creative, in review
const BRIEF = id(32); // brief, in review
const ASSET = id(40);
const DRAFT_ASSET = id(41);
const FILE = id(50);
const DRAFT_FILE = id(51);
const VERSION = id(60);
const DRAFT_VERSION = id(61);
const SHARED = id(70);
const INTERNAL = id(71);
const REQUEST = id(80);
const OTHER = (own: string) => id(Number(own.slice(-12)) + 100);

const owner: Identity = { role: 'app_member', profileId: OWNER };
const editor: Identity = { role: 'app_member', profileId: EDITOR };
const viewer: Identity = { role: 'app_member', profileId: VIEWER };
const stranger: Identity = { role: 'app_member', profileId: STRANGER };
const client: Identity = {
  role: 'app_client',
  linkId: LINK,
  clientId: CLIENT,
};
const nobody: Identity = { role: 'app_member', profileId: '' };

function workspaceSeed(own: (value: string) => string, person: string) {
  const v = (value: string) => `'${own(value)}'`;
  const p = `'${person}'`;
  return `
    insert into app.workspaces (id, name, created_by) values (${v(STUDIO)}, 'W', ${p});
    insert into app.memberships values (${v(STUDIO)}, ${p}, 'owner');
    insert into app.subscriptions (workspace_id) values (${v(STUDIO)});
    insert into app.invitations (workspace_id, email, role, token_hash, invited_by)
      values (${v(STUDIO)}, 'new@example.com', 'editor', 'hash-${own(STUDIO)}', ${p});
    insert into app.files (id, workspace_id, storage_path, name, mime_type, size_bytes, uploaded_by) values
      (${v(FILE)}, ${v(STUDIO)}, 'a', 'a.jpg', 'image/jpeg', 1, ${p}),
      (${v(DRAFT_FILE)}, ${v(STUDIO)}, 'b', 'b.jpg', 'image/jpeg', 1, ${p});
    insert into app.brand_kits (workspace_id, name) values (${v(STUDIO)}, 'Kit');
    insert into app.projects (id, workspace_id, name, cover_key, background_key, created_by)
      values (${v(PROJECT)}, ${v(STUDIO)}, 'P', 'bag', 'sand', ${p});
    insert into app.project_budgets values (${v(PROJECT)}, 100, 'MXN');
    insert into app.pieces (id, project_id, kind, title, status, position, created_by) values
      (${v(DRAFT)}, ${v(PROJECT)}, 'creative', 'Draft', 'draft', 1, ${p}),
      (${v(IN_REVIEW)}, ${v(PROJECT)}, 'creative', 'Set', 'in_review', 1, ${p}),
      (${v(BRIEF)}, ${v(PROJECT)}, 'brief', 'Brief', 'in_review', 2, ${p});
    insert into app.piece_costs values (${v(IN_REVIEW)}, 100, 'MXN');
    insert into app.documents (piece_id, updated_by) values (${v(BRIEF)}, ${p});
    insert into app.document_versions (piece_id, number, content, created_by)
      values (${v(BRIEF)}, 1, '{}', ${p});
    insert into app.assets (id, piece_id, name) values
      (${v(ASSET)}, ${v(IN_REVIEW)}, 'A'), (${v(DRAFT_ASSET)}, ${v(DRAFT)}, 'B');
    insert into app.asset_versions (id, asset_id, number, file_id, created_by) values
      (${v(VERSION)}, ${v(ASSET)}, 1, ${v(FILE)}, ${p}),
      (${v(DRAFT_VERSION)}, ${v(DRAFT_ASSET)}, 1, ${v(DRAFT_FILE)}, ${p});
    insert into app.share_links (id, project_id, created_by) values (${v(LINK)}, ${v(PROJECT)}, ${p});
    insert into app.clients values (${v(CLIENT)}, ${v(LINK)}, 'Laura', 'laura@example.com'),
      (${v(COLLEAGUE)}, ${v(LINK)}, 'Pablo', 'pablo@example.com');
    insert into app.comment_threads (id, piece_id, visibility) values
      (${v(SHARED)}, ${v(IN_REVIEW)}, 'shared'), (${v(INTERNAL)}, ${v(IN_REVIEW)}, 'internal');
    insert into app.comments (id, thread_id, body, actor_kind, actor_profile_id) values
      (${v(SHARED)}, ${v(SHARED)}, 'shared', 'person', ${p}),
      (${v(INTERNAL)}, ${v(INTERNAL)}, 'internal', 'person', ${p});
    insert into app.comment_mentions values (${v(SHARED)}, ${p});
    insert into app.reviews (piece_id, asset_version_id, decision, actor_kind, actor_profile_id)
      values (${v(IN_REVIEW)}, ${v(VERSION)}, 'approved', 'person', ${p});
    insert into app.activity_events (workspace_id, project_id, type, actor_kind, actor_profile_id)
      values (${v(STUDIO)}, ${v(PROJECT)}, 'project.created', 'person', ${p});
    insert into app.notifications (profile_id, event_id, kind)
      select ${p}, max(id), 'mention' from app.activity_events;
    insert into app.ai_conversations (id, project_id, profile_id) values (${v(REQUEST)}, ${v(PROJECT)}, ${p});
    insert into app.ai_requests (id, workspace_id, profile_id, kind) values (${v(REQUEST)}, ${v(STUDIO)}, ${p}, 'chat');
    insert into app.ai_messages (conversation_id, role) values (${v(REQUEST)}, 'user');
    insert into app.credit_entries (workspace_id, period_start, kind, amount)
      values (${v(STUDIO)}, current_date, 'grant', 100);`;
}

describe('Row permissions (e2e)', () => {
  let db: PGlite;

  beforeAll(async () => {
    db = await createDatabase();
    await db.exec(`
      insert into app.profiles (id, full_name) values
        ('${OWNER}', 'Inés'), ('${EDITOR}', 'Sofía'), ('${VIEWER}', 'Bruno'), ('${STRANGER}', 'Eva');
      ${workspaceSeed((value) => value, OWNER)}
      insert into app.memberships values ('${STUDIO}', '${EDITOR}', 'editor'), ('${STUDIO}', '${VIEWER}', 'viewer');
      ${workspaceSeed(OTHER, STRANGER)}
      insert into app.ai_daily_spend values (current_date, 1);
      insert into app.stripe_events (id, type) values ('evt', 'invoice.paid');`);
  }, 60_000);

  afterAll(() => db.close());

  const query = (who: Identity, sql: string) =>
    actAs(db, who, (tx) => tx.query<Record<string, unknown>>(sql));
  const changed = async (who: Identity, sql: string) =>
    (await query(who, sql)).affectedRows;
  const DENIED = /permission denied|row-level security|shared threads/;

  /** Rows each identity sees, or null when the table itself is off limits. */
  async function visible(who: Identity) {
    const { rows } = await db.query<{ tablename: string }>(
      `select tablename from pg_tables where schemaname = 'app' order by 1`,
    );
    const counts: Record<string, number | null> = {};
    for (const { tablename } of rows) {
      counts[tablename] = await query(who, `select * from app.${tablename}`)
        .then((result) => result.rows.length)
        .catch(() => null);
    }
    return counts;
  }

  const EVERY_MEMBER = {
    activity_events: 1,
    ai_daily_spend: null,
    asset_versions: 2,
    assets: 2,
    brand_kits: 1,
    clients: 2,
    comment_mentions: 1,
    comment_threads: 2,
    comments: 2,
    document_versions: 1,
    documents: 1,
    files: 2,
    deleted_files: null,
    former_members: null,
    idempotency_keys: 0,
    memberships: 3,
    pieces: 3,
    profiles: 3,
    projects: 1,
    reviews: 1,
    stripe_events: null,
    workspaces: 1,
  };
  const PRIVATE_TO_OTHERS = {
    ai_conversations: 0,
    ai_messages: 0,
    ai_requests: 0,
    credit_entries: 0,
    invitations: 0,
    notifications: 0,
    subscriptions: 0,
  };

  describe('reading', () => {
    it('protects every table', async () => {
      const { rows } = await db.query(
        `select relname from pg_class where relnamespace = 'app'::regnamespace
         and relkind = 'r' and not relrowsecurity`,
      );
      expect(rows).toEqual([]);
    });

    it('shows the owner everything in the workspace', async () => {
      expect(await visible(owner)).toEqual({
        ...EVERY_MEMBER,
        ai_conversations: 1,
        ai_messages: 1,
        ai_requests: 1,
        credit_entries: 1,
        invitations: 1,
        notifications: 1,
        piece_costs: 1,
        project_budgets: 1,
        share_links: 1,
        subscriptions: 1,
      });
    });

    it('hides billing, invitations and private items from the editor', async () => {
      expect(await visible(editor)).toEqual({
        ...EVERY_MEMBER,
        ...PRIVATE_TO_OTHERS,
        piece_costs: 1,
        project_budgets: 1,
        share_links: 1,
      });
    });

    it('also hides amounts and links from the viewer', async () => {
      expect(await visible(viewer)).toEqual({
        ...EVERY_MEMBER,
        ...PRIVATE_TO_OTHERS,
        piece_costs: 0,
        project_budgets: 0,
        share_links: 0,
      });
    });

    it('shows the client only shared work that is not a draft', async () => {
      const counts = Object.entries(await visible(client));
      expect(
        Object.fromEntries(counts.filter(([, count]) => count !== null)),
      ).toEqual({
        asset_versions: 1,
        assets: 1,
        clients: 1,
        comment_threads: 1,
        comments: 1,
        document_versions: 1,
        documents: 1,
        files: 1,
        pieces: 2,
        projects: 1,
        reviews: 1,
        share_links: 1,
      });
    });

    it('keeps the name of someone who left, but not their access', async () => {
      await actAs(db, owner, async (tx) => {
        await tx.exec(
          `delete from app.memberships where profile_id = '${EDITOR}'`,
        );
        const names = await tx.query(
          `select full_name from app.profiles where id = '${EDITOR}'`,
        );
        expect(names.rows).toEqual([{ full_name: 'Sofía' }]);
        await tx.exec(`set local app.profile_id = '${EDITOR}'`);
        const left = await tx.query(
          `select id from app.projects union select id from app.profiles`,
        );
        expect(left.rows).toEqual([{ id: EDITOR }]);
      });
    });

    it('tells the client who answered, and nothing else about them', async () => {
      const names = await query(client, 'select full_name from app.profiles');
      expect(names.rows).toEqual([{ full_name: 'Inés' }]);
      await expect(
        query(client, 'select job_title from app.profiles'),
      ).rejects.toThrow(DENIED);
    });

    it('shows nothing without an identity', async () => {
      const counts = Object.values(await visible(nobody));
      expect(counts.every((count) => !count)).toBe(true);
    });

    it.each([
      ['revoked', `revoked_at = now()`],
      ['expired', `expires_at = now() - interval '1 minute'`],
    ])('closes a link once it is %s', async (_, change) => {
      const rows = await db.transaction(async (tx) => {
        await tx.exec(
          `update app.share_links set ${change} where id = '${LINK}';
           set local app.share_link_id = '${LINK}'; set local app.client_id = '${CLIENT}';
           set local role app_client`,
        );
        const result = await tx.query('select id from app.pieces');
        await tx.rollback();
        return result.rows;
      });
      expect(rows).toEqual([]);
    });
  });

  describe('writing', () => {
    const newPiece = (by: string, project = PROJECT) =>
      `insert into app.pieces (project_id, kind, title, position, created_by)
       values ('${project}', 'copy', 'New', 3, '${by}') returning id`;
    const comment = (thread: string, by: string) =>
      `insert into app.comments (thread_id, body, actor_kind, actor_profile_id)
       values ('${thread}', 'Hi', 'person', '${by}') returning id`;
    const clientComment = (thread: string, by = CLIENT) =>
      `insert into app.comments (thread_id, body, actor_kind, actor_client_id)
       values ('${thread}', 'Hi', 'client', '${by}') returning id`;
    const clientReview = (piece: string, version: string) =>
      `insert into app.reviews (piece_id, asset_version_id, decision, actor_kind, actor_client_id)
       values ('${piece}', '${version}', 'approved', 'client', '${CLIENT}') returning id`;

    it.each<[string, Identity, string]>([
      ['editor adds a piece', editor, newPiece(EDITOR)],
      [
        'editor renames a project',
        editor,
        `update app.projects set name = 'X'`,
      ],
      ['viewer comments', viewer, comment(INTERNAL, VIEWER)],
      [
        'owner edits their comment',
        owner,
        `update app.comments set body = 'X' where id = '${SHARED}'`,
      ],
      [
        'owner changes a role',
        owner,
        `update app.memberships set role = 'editor' where profile_id = '${VIEWER}'`,
      ],
      [
        'owner removes someone',
        owner,
        `delete from app.memberships where profile_id = '${VIEWER}'`,
      ],
      [
        'editor leaves',
        editor,
        `delete from app.memberships where profile_id = '${EDITOR}'`,
      ],
      ['owner deletes the workspace', owner, `delete from app.workspaces`],
      [
        'owner marks a notice as read',
        owner,
        `update app.notifications set read_at = now()`,
      ],
      ['client comments', client, clientComment(SHARED)],
      ['client approves', client, clientReview(IN_REVIEW, VERSION)],
      [
        'client opens a shared thread',
        client,
        `insert into app.comment_threads (piece_id, visibility) values ('${IN_REVIEW}', 'shared') returning id`,
      ],
    ])('allows: %s', async (_, who, sql) => {
      expect(await changed(who, sql)).toBe(1);
    });

    it.each<[string, Identity, string]>([
      ['viewer adds a piece', viewer, newPiece(VIEWER)],
      ['editor signs as someone else', editor, newPiece(OWNER)],
      [
        'editor writes in another workspace',
        editor,
        newPiece(EDITOR, OTHER(PROJECT)),
      ],
      ['stranger comments here', stranger, comment(SHARED, STRANGER)],
      [
        'editor moves a project to another workspace',
        editor,
        `update app.projects set workspace_id = '${OTHER(STUDIO)}'`,
      ],
      [
        'editor uses a cover from another workspace',
        editor,
        `update app.projects set cover_key = null, background_key = null, cover_file_id = '${OTHER(FILE)}'`,
      ],
      [
        'editor publishes a file from another workspace',
        editor,
        `insert into app.asset_versions (asset_id, number, file_id, created_by) values ('${ASSET}', 2, '${OTHER(FILE)}', '${EDITOR}')`,
      ],
      [
        'owner adds a person without an invitation',
        owner,
        `insert into app.memberships values ('${STUDIO}', '${STRANGER}', 'editor')`,
      ],
      [
        'editor invites',
        editor,
        `insert into app.invitations (workspace_id, email, role, token_hash, invited_by) values ('${STUDIO}', 'x@example.com', 'owner', 'x', '${EDITOR}')`,
      ],
      [
        'owner changes their plan',
        owner,
        `update app.subscriptions set plan = 'team'`,
      ],
      [
        'owner grants credits',
        owner,
        `insert into app.credit_entries (workspace_id, period_start, kind, amount) values ('${STUDIO}', current_date, 'grant', 999)`,
      ],
      [
        'editor sets the cost of an AI request',
        editor,
        `insert into app.ai_requests (workspace_id, profile_id, kind, cost_usd) values ('${STUDIO}', '${EDITOR}', 'chat', 0)`,
      ],
      [
        'owner forges an AI answer',
        owner,
        `insert into app.ai_messages (conversation_id, role) values ('${REQUEST}', 'assistant')`,
      ],
      [
        'client comments on an internal thread',
        client,
        clientComment(INTERNAL),
      ],
      [
        'client signs as another client',
        client,
        clientComment(SHARED, COLLEAGUE),
      ],
      ['client approves a draft', client, clientReview(DRAFT, DRAFT_VERSION)],
      [
        'client approves a version of another piece',
        client,
        clientReview(IN_REVIEW, DRAFT_VERSION),
      ],
      [
        'client opens an internal thread',
        client,
        `insert into app.comment_threads (piece_id) values ('${IN_REVIEW}')`,
      ],
      [
        'client edits a piece',
        client,
        `update app.pieces set status = 'approved'`,
      ],
    ])('denies: %s', async (_, who, sql) => {
      await expect(query(who, sql)).rejects.toThrow(DENIED);
    });

    it.each<[string, Identity, string]>([
      [
        'viewer renames a project',
        viewer,
        `update app.projects set name = 'X'`,
      ],
      [
        'editor renames the workspace',
        editor,
        `update app.workspaces set name = 'X'`,
      ],
      [
        'editor makes themselves owner',
        editor,
        `update app.memberships set role = 'owner'`,
      ],
      [
        'editor edits a comment by the owner',
        editor,
        `update app.comments set body = 'X'`,
      ],
      [
        'stranger deletes our files',
        stranger,
        `delete from app.files where workspace_id = '${STUDIO}'`,
      ],
    ])('ignores: %s', async (_, who, sql) => {
      expect(await changed(who, sql)).toBe(0);
    });

    it('leaves nothing personal when an account is deleted', async () => {
      await db.transaction(async (tx) => {
        await tx.exec(`
          insert into auth.users values ('${EDITOR}', 'Sofia@Example.com');
          insert into app.invitations (workspace_id, email, role, token_hash, invited_by, accepted_at)
            values ('${STUDIO}', 'sofia@example.com', 'editor', 'sofia', '${OWNER}', now());
          insert into app.comments (thread_id, body, actor_kind, actor_profile_id)
            values ('${SHARED}', 'Work', 'person', '${EDITOR}');
          insert into app.ai_conversations (project_id, profile_id) values ('${PROJECT}', '${EDITOR}');
          insert into app.ai_requests (workspace_id, profile_id, kind, input)
            values ('${STUDIO}', '${EDITOR}', 'chat', '{"text": "private"}');
          set local app.profile_id = '${EDITOR}'; set local role app_member;
          select app.delete_account('{}');
          reset role;`);
        const { rows } = await tx.query(`select
          (select full_name from app.profiles where id = '${EDITOR}') as name,
          (select body from app.comments where actor_profile_id = '${EDITOR}') as work,
          (select input from app.ai_requests where profile_id = '${EDITOR}') as input,
          (select count(*)::int from auth.users) as users,
          (select count(*)::int from app.invitations where token_hash = 'sofia') as invitations,
          (select count(*)::int from app.ai_conversations where profile_id = '${EDITOR}') as chats,
          (select count(*)::int from app.memberships where profile_id = '${EDITOR}') as memberships`);
        expect(rows).toEqual([
          {
            name: 'Deleted account',
            work: 'Work',
            input: {},
            users: 0,
            invitations: 0,
            chats: 0,
            memberships: 0,
          },
        ]);
        await tx.rollback();
      });
    });

    it('gives a new workspace an owner and a plan', async () => {
      await actAs(db, stranger, async (tx) => {
        const { rows } = await tx.query<{ id: string }>(
          `select app.create_workspace('New') as id`,
        );
        const { rows: found } = await tx.query(
          `select m.role, s.plan from app.memberships m
           join app.subscriptions s using (workspace_id) where workspace_id = $1`,
          [rows[0].id],
        );
        expect(found).toEqual([{ role: 'owner', plan: 'free' }]);
      });
    });

    it('accepts an invitation once, and only for its email', async () => {
      const accept = (email: string) =>
        `select app.accept_invitation('hash-${STUDIO}', '${email}') as id`;
      await actAs(db, stranger, async (tx) => {
        const run = async (email: string) =>
          (await tx.query<{ id: string | null }>(accept(email))).rows[0].id;
        expect(await run('other@example.com')).toBeNull();
        expect(await run('New@Example.com')).toBe(STUDIO);
        expect(await run('new@example.com')).toBeNull();
      });
    });
  });

  describe('rules', () => {
    const service: Identity = { role: 'app_service' };

    it.each<[string, Identity, string, RegExp]>([
      [
        'a workspace without owner',
        owner,
        `delete from app.memberships where profile_id = '${OWNER}'`,
        /one owner/,
      ],
      [
        'an owner who steps down alone',
        owner,
        `update app.memberships set role = 'viewer' where profile_id = '${OWNER}'`,
        /one owner/,
      ],
      [
        'editing the history',
        service,
        `update app.activity_events set type = 'x'`,
        /only accepts new rows/,
      ],
      [
        'deleting credits',
        service,
        `delete from app.credit_entries`,
        /only accepts new rows/,
      ],
      [
        'a document on a creative',
        service,
        `insert into app.documents (piece_id, updated_by) values ('${DRAFT}', '${OWNER}')`,
        /does not accept/,
      ],
      [
        'an asset on a brief',
        service,
        `insert into app.assets (piece_id, name) values ('${BRIEF}', 'A')`,
        /does not accept/,
      ],
      [
        'another currency',
        service,
        `update app.project_budgets set currency = 'USD'`,
        /workspace currency/,
      ],
      [
        'a client in an internal thread',
        service,
        `insert into app.comments (thread_id, body, actor_kind, actor_client_id) values ('${INTERNAL}', 'Hi', 'client', '${CLIENT}')`,
        /shared threads/,
      ],
    ])('rejects %s', async (_, who, sql, message) => {
      await expect(query(who, sql)).rejects.toThrow(message);
    });

    it('lets the service delete a full project', async () => {
      const left = await actAs(db, service, async (tx) => {
        await tx.exec(
          `delete from app.projects where id = '${PROJECT}'; set constraints all immediate`,
        );
        return tx.query(
          `select 1 from app.pieces where project_id = '${PROJECT}'`,
        );
      });
      expect(left.rows).toEqual([]);
    });
  });
});
