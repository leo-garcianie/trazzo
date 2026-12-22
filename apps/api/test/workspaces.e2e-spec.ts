import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import {
  accountExportSchema,
  errorSchema,
  meSchema,
  membersSchema,
  sentInvitationSchema,
  workspaceSchema,
  type MemberRole,
} from '@trazzo/contracts';
import type { CryptoKey } from 'jose';
import { sql } from 'kysely';
import request from 'supertest';
import { DatabaseService } from './../src/database/database.service.js';
import type { Tx } from './../src/database/schema.js';
import { createTestApp, signSession } from './app.js';

describe('Workspaces (e2e)', () => {
  let app: INestApplication<Server>;
  let key: CryptoKey;

  beforeAll(async () => {
    ({ app, privateKey: key } = await createTestApp());
  });
  afterAll(() => app.close());

  const service = <T>(run: (tx: Tx) => Promise<T>) =>
    app.get(DatabaseService).actAs({ role: 'app_service' }, run);

  /** Someone who signed in, with their own requests. */
  async function newPerson() {
    const id = randomUUID();
    const email = `${id}@example.com`;
    const token = await signSession(key, id, { email });
    const call =
      (method: 'get' | 'post' | 'patch' | 'delete') =>
      (path: string, body?: object) =>
        request(app.getHttpServer())
          [method](`/api/v1${path}`)
          .set('Authorization', `Bearer ${token}`)
          .send(body);
    return {
      id,
      email,
      get: call('get'),
      post: call('post'),
      patch: call('patch'),
      delete: call('delete'),
    };
  }
  type Person = Awaited<ReturnType<typeof newPerson>>;

  const myWorkspaces = async (person: Person) =>
    meSchema.parse((await person.get('/me')).body).workspaces;
  const codeOf = (res: { body: unknown }) => errorSchema.parse(res.body).code;

  async function newTeam() {
    const owner = await newPerson();
    const [{ id }] = await myWorkspaces(owner);
    await service((tx) =>
      tx
        .updateTable('app.subscriptions')
        .set({ plan: 'team' })
        .where('workspace_id', '=', id)
        .execute(),
    );
    const invite = async (email: string, role: MemberRole = 'editor') => {
      const res = await owner
        .post(`/workspaces/${id}/invitations`, { email, role })
        .expect(201);
      return sentInvitationSchema.parse(res.body);
    };
    const join = async (role: MemberRole) => {
      const person = await newPerson();
      const { token } = await invite(person.email, role);
      await person.post('/invitations/accept', { token }).expect(200);
      return person;
    };
    return { id, path: `/workspaces/${id}`, owner, invite, join };
  }

  describe('profile', () => {
    it('changes only what is sent', async () => {
      const person = await newPerson();
      const before = meSchema.parse((await person.get('/me')).body);
      const changes = { jobTitle: 'Directora', timezone: 'Europe/Madrid' };
      const res = await person.patch('/me', changes).expect(200);
      expect(meSchema.parse(res.body)).toEqual({
        ...before,
        profile: { ...before.profile, ...changes },
      });
    });

    it('clears the job title', async () => {
      const person = await newPerson();
      await person.patch('/me', { jobTitle: 'Directora' }).expect(200);
      const res = await person.patch('/me', { jobTitle: null }).expect(200);
      expect(meSchema.parse(res.body).profile.jobTitle).toBeNull();
    });

    it.each([
      {},
      { fullName: '  ' },
      { locale: 'fr' },
      { timezone: 'Mars/Base' },
      { id: randomUUID() },
    ])('rejects %j', async (changes) => {
      await (await newPerson()).patch('/me', changes).expect(400);
    });
  });

  describe('workspace', () => {
    it('creates another one, even on a first visit', async () => {
      const person = await newPerson();
      const res = await person
        .post('/workspaces', { name: ' Estudio ' })
        .expect(201);
      const created = workspaceSchema.parse(res.body);
      expect(created).toMatchObject({ name: 'Estudio', role: 'owner' });
      expect(await myWorkspaces(person)).toContainEqual(created);
    });

    it('is created once when the request is repeated', async () => {
      const person = await newPerson();
      const key = randomUUID();
      const create = (name: string, who = person) =>
        who.post('/workspaces', { name }).set('Idempotency-Key', key);

      const [first, second] = await Promise.all([create('A'), create('A')]);
      expect([first.status, second.status]).toEqual([201, 201]);
      expect(second.body).toEqual(first.body);
      expect(await myWorkspaces(person)).toHaveLength(2);

      const reused = await create('B').expect(409);
      expect(codeOf(reused)).toBe('request.key_reused');
      await create('A').set('Idempotency-Key', 'x'.repeat(101)).expect(400);

      // Another person may use the same key without seeing this answer.
      const other = await create('A', await newPerson()).expect(201);
      expect(other.body).not.toEqual(first.body);
    });

    it('is renamed by its owner', async () => {
      const { owner, path } = await newTeam();
      const res = await owner.patch(path, { name: 'Nuevo' }).expect(200);
      expect(workspaceSchema.parse(res.body).name).toBe('Nuevo');
    });
  });

  describe('members', () => {
    it('lists people, and invitations only to the owner', async () => {
      const { owner, path, invite, join } = await newTeam();
      const editor = await join('editor');
      const { token: _, ...pending } = await invite('ana@example.com');
      const list = async (person: Person) =>
        membersSchema.parse((await person.get(`${path}/members`)).body);

      const forOwner = await list(owner);
      expect(
        forOwner.members.map(({ profileId, role }) => [profileId, role]),
      ).toEqual([
        [owner.id, 'owner'],
        [editor.id, 'editor'],
      ]);
      expect(forOwner.invitations).toEqual([pending]);
      expect(await list(editor)).toEqual({ ...forOwner, invitations: [] });
    });

    it('changes a role', async () => {
      const { id, owner, path, join } = await newTeam();
      const editor = await join('editor');
      await owner
        .patch(`${path}/members/${editor.id}`, { role: 'viewer' })
        .expect(204);
      expect(await myWorkspaces(editor)).toContainEqual(
        expect.objectContaining({ id, role: 'viewer' }),
      );
    });

    it('takes access away at once', async () => {
      const { owner, path, join } = await newTeam();
      const editor = await join('editor');
      await owner.delete(`${path}/members/${editor.id}`).expect(204);
      await editor.get(`${path}/members`).expect(404);
    });

    it('always keeps an owner', async () => {
      const { owner, path, join } = await newTeam();
      const me = `${path}/members/${owner.id}`;
      const demoted = await owner.patch(me, { role: 'viewer' }).expect(409);
      expect(codeOf(demoted)).toBe('workspace.last_owner');
      expect(codeOf(await owner.delete(me).expect(409))).toBe(
        'workspace.last_owner',
      );
      await join('owner');
      await owner.patch(me, { role: 'viewer' }).expect(204);
    });

    it('answers 404 for someone who is not a member', async () => {
      const { owner, path } = await newTeam();
      const someone = `${path}/members/${randomUUID()}`;
      await owner.patch(someone, { role: 'viewer' }).expect(404);
      await owner.delete(someone).expect(404);
    });
  });

  it('keeps a history of who did what', async () => {
    const { id, path, owner, invite, join } = await newTeam();
    const editor = await join('editor');
    // Inviting a member again changes nothing.
    const { token } = await invite(editor.email, 'owner');
    await editor.post('/invitations/accept', { token }).expect(200);
    const viewer = await join('viewer');
    const second = await join('editor');
    const member = `${path}/members/${editor.id}`;
    await owner.patch(path, { name: 'Nuevo' }).expect(200);
    await owner.patch(path, { name: 'Nuevo' }).expect(200);
    await owner.patch(member, { role: 'viewer' }).expect(204);
    await owner.patch(member, { role: 'viewer' }).expect(204);
    await owner.delete(member).expect(204);
    await viewer.delete(`${path}/members/${viewer.id}`).expect(204);
    const own = (await myWorkspaces(second)).find((w) => w.role === 'owner')!;
    await second.delete('/me', { deleteWorkspaces: [own.id] }).expect(204);
    // What fails leaves no trace.
    await owner.delete(`${path}/members/${owner.id}`).expect(409);

    const events = await service((tx) =>
      tx
        .selectFrom('app.activity_events')
        .where('workspace_id', '=', id)
        .orderBy('id')
        .select(['type', 'actor_profile_id as by', 'data'])
        .execute(),
    );
    const change = { profileId: editor.id, from: 'editor', to: 'viewer' };
    expect(events).toEqual([
      { type: 'workspace.created', by: owner.id, data: {} },
      { type: 'member.joined', by: editor.id, data: { role: 'editor' } },
      { type: 'member.joined', by: viewer.id, data: { role: 'viewer' } },
      { type: 'member.joined', by: second.id, data: { role: 'editor' } },
      {
        type: 'workspace.renamed',
        by: owner.id,
        data: { from: owner.id, to: 'Nuevo' },
      },
      { type: 'member.role_changed', by: owner.id, data: change },
      {
        type: 'member.removed',
        by: owner.id,
        data: { profileId: editor.id },
      },
      { type: 'member.left', by: viewer.id, data: {} },
      { type: 'member.left', by: second.id, data: {} },
    ]);
  });

  describe('leaving', () => {
    it('lets anyone go, and their colleagues stay', async () => {
      const { id, path, owner, join } = await newTeam();
      const viewer = await join('viewer');
      const other = await join('viewer');
      await viewer.delete(`${path}/members/${other.id}`).expect(403);
      await viewer.delete(`${path}/members/${viewer.id}`).expect(204);
      expect(await myWorkspaces(viewer)).not.toContainEqual(
        expect.objectContaining({ id }),
      );
      const list = await owner.get(`${path}/members`);
      expect(membersSchema.parse(list.body).members).toHaveLength(2);
    });
  });

  describe('my data', () => {
    it('is downloaded as a file', async () => {
      const person = await newPerson();
      const { profile, workspaces } = meSchema.parse(
        (await person.get('/me')).body,
      );
      const res = await person.get('/me/export').expect(200);
      expect(res.headers['content-disposition']).toContain('attachment');
      expect(accountExportSchema.parse(res.body)).toEqual({
        profile: { ...profile, email: person.email },
        workspaces,
        comments: [],
        reviews: [],
        conversations: [],
      });
    });

    it('includes what the person wrote', async () => {
      const person = await newPerson();
      const [workspace] = await myWorkspaces(person);
      const project = randomUUID();
      const piece = randomUUID();
      const thread = randomUUID();
      const chat = randomUUID();
      await service(async (tx) => {
        await sql`insert into app.projects (id, workspace_id, name, cover_key, background_key, created_by)
          values (${project}, ${workspace.id}, 'P', 'bag', 'sand', ${person.id})`.execute(
          tx,
        );
        await sql`insert into app.pieces (id, project_id, kind, title, position, created_by)
          values (${piece}, ${project}, 'copy', 'T', 1, ${person.id})`.execute(
          tx,
        );
        await sql`insert into app.comment_threads (id, piece_id) values (${thread}, ${piece})`.execute(
          tx,
        );
        await sql`insert into app.comments (thread_id, body, actor_kind, actor_profile_id, deleted_at)
          values (${thread}, 'Hola', 'person', ${person.id}, null),
            (${thread}, 'Borrado', 'person', ${person.id}, now())`.execute(tx);
        await sql`insert into app.ai_conversations (id, project_id, profile_id, title)
          values (${chat}, ${project}, ${person.id}, 'Ideas')`.execute(tx);
        await sql`insert into app.ai_messages (conversation_id, role, content)
          values (${chat}, 'user', 'Dame ideas')`.execute(tx);
      });
      const res = await person.get('/me/export').expect(200);
      expect(accountExportSchema.parse(res.body)).toMatchObject({
        comments: [{ pieceId: piece, body: 'Hola' }],
        conversations: [
          {
            title: 'Ideas',
            messages: [{ role: 'user', content: 'Dame ideas' }],
          },
        ],
      });
    });

    it('is not deleted until every workspace has a destiny', async () => {
      const { id, owner, path, join } = await newTeam();
      const editor = await join('editor');
      const second = workspaceSchema.parse(
        (await owner.post('/workspaces', { name: 'zeta' })).body,
      );
      const erase = (deleteWorkspaces: string[]) =>
        owner.delete('/me', { deleteWorkspaces });

      const missing = async (confirmed: string[]) => {
        const res = await erase(confirmed).expect(409);
        const { code, details } = errorSchema.parse(res.body);
        expect(code).toBe('account.only_owner');
        return details.workspaces;
      };
      const team = { id, name: owner.id, people: 2 };
      const alone = { id: second.id, name: 'zeta', people: 1 };
      expect(await missing([])).toEqual([team, alone]);
      expect(await missing([second.id])).toEqual([team]);
      expect(await myWorkspaces(owner)).toHaveLength(2);

      // Handed over: it stays, even if the request asks to delete it.
      await owner
        .patch(`${path}/members/${editor.id}`, { role: 'owner' })
        .expect(204);
      await erase([id, second.id]).expect(204);
      await owner.get('/me').expect(401);
      await owner.post('/workspaces', { name: 'X' }).expect(401);
      const list = await editor.get(`${path}/members`).expect(200);
      expect(membersSchema.parse(list.body).members).toEqual([
        expect.objectContaining({ profileId: editor.id, role: 'owner' }),
      ]);
      const gone = await service((tx) =>
        tx
          .selectFrom('app.workspaces')
          .where('id', '=', second.id)
          .select('id')
          .execute(),
      );
      expect(gone).toEqual([]);
    });

    it('needs the list of workspaces to delete', async () => {
      await (await newPerson()).delete('/me').expect(400);
    });
  });

  describe('invitations', () => {
    it('lets in someone who had no account', async () => {
      const { id, join } = await newTeam();
      const viewer = await join('viewer');
      const workspaces = await myWorkspaces(viewer);
      expect(workspaces).toHaveLength(2);
      expect(workspaces).toContainEqual(
        expect.objectContaining({ id, role: 'viewer' }),
      );
    });

    it('never stores the token', async () => {
      const { id, invite } = await newTeam();
      const { token } = await invite('ana@example.com');
      const rows = await service((tx) =>
        tx
          .selectFrom('app.invitations')
          .where('workspace_id', '=', id)
          .select('token_hash')
          .execute(),
      );
      expect(rows).toHaveLength(1);
      expect(rows[0].token_hash).not.toContain(token);
    });

    it('can be opened twice by the same person', async () => {
      const { id, invite } = await newTeam();
      const person = await newPerson();
      const { token } = await invite(person.email.toUpperCase());
      await person.post('/invitations/accept', { token }).expect(200);
      const res = await person.post('/invitations/accept', { token });
      expect(res.body).toEqual({ workspaceId: id });
    });

    it('does not let back in someone who was removed', async () => {
      const { owner, path, invite } = await newTeam();
      const person = await newPerson();
      const { token } = await invite(person.email);
      await person.post('/invitations/accept', { token }).expect(200);
      await owner.delete(`${path}/members/${person.id}`).expect(204);
      const res = await person.post('/invitations/accept', { token });
      expect([res.status, codeOf(res)]).toEqual([409, 'invitation.used']);
    });

    it('explains why it does not work and who can help', async () => {
      const { id, owner, invite } = await newTeam();
      const person = await newPerson();
      const { token, id: invitation } = await invite(person.email);
      const accept = (who: Person, value = token) =>
        who.post('/invitations/accept', { token: value });

      const res = await accept(await newPerson()).expect(409);
      expect(errorSchema.parse(res.body)).toMatchObject({
        code: 'invitation.wrong_email',
        details: { workspaceName: owner.id, invitedBy: owner.id },
      });
      expect(JSON.stringify(res.body)).not.toContain(person.email);

      await service((tx) =>
        tx
          .updateTable('app.invitations')
          .set({ expires_at: new Date(0) })
          .where('workspace_id', '=', id)
          .execute(),
      );
      expect(codeOf(await accept(person))).toBe('invitation.expired');
      await owner.delete(`/invitations/${invitation}`).expect(204);
      expect(codeOf(await accept(person))).toBe('invitation.revoked');
      await accept(person, 'unknown').expect(404);
    });

    it('replaces the link when it is sent again', async () => {
      const { owner, invite } = await newTeam();
      const person = await newPerson();
      const { id, token } = await invite(person.email);
      const res = await owner.post(`/invitations/${id}/resend`).expect(200);
      await person.post('/invitations/accept', { token }).expect(404);
      const again = sentInvitationSchema.parse(res.body);
      expect(again.email).toBe(person.email);
      await person
        .post('/invitations/accept', { token: again.token })
        .expect(200);
      await owner.post(`/invitations/${id}/resend`).expect(404);
    });

    it('keeps one pending per email', async () => {
      const { owner, path, invite } = await newTeam();
      await invite('ana@example.com');
      const res = await owner.post(`${path}/invitations`, {
        email: 'Ana@Example.com',
        role: 'viewer',
      });
      expect([res.status, codeOf(res)]).toEqual([
        409,
        'invitation.already_pending',
      ]);
    });

    it('respects the limit of people, counting pending ones', async () => {
      const guest = { email: 'ana@example.com', role: 'editor' };
      const free = await newPerson();
      const [{ id }] = await myWorkspaces(free);
      const res = await free.post(`/workspaces/${id}/invitations`, guest);
      expect(res.status).toBe(402);
      expect(errorSchema.parse(res.body)).toMatchObject({
        code: 'plan.people_limit',
        details: { plan: 'free', limit: 1 },
      });

      const team = await newTeam();
      const invitations = Array.from({ length: 11 }, (_, n) =>
        team.owner.post(`${team.path}/invitations`, {
          ...guest,
          email: `${n}@example.com`,
        }),
      );
      const statuses = (await Promise.all(invitations)).map((r) => r.status);
      expect(statuses.filter((status) => status === 201)).toHaveLength(9);
      expect(statuses.filter((status) => status === 402)).toHaveLength(2);
    });
  });

  it('answers 403 to members without the role and 404 to outsiders', async () => {
    const { path, owner, invite, join } = await newTeam();
    const invitation = await invite('ana@example.com');
    const people: [Person, number][] = [
      [await join('editor'), 403],
      [await join('viewer'), 403],
      [await newPerson(), 404],
    ];
    for (const [person, status] of people) {
      const member = `${path}/members/${owner.id}`;
      const guest = { email: 'x@example.com', role: 'owner' };
      await person.patch(path, { name: 'X' }).expect(status);
      await person.patch(member, { role: 'viewer' }).expect(status);
      await person.delete(member).expect(status);
      await person.post(`${path}/invitations`, guest).expect(status);
      // Invitations do not even exist for them.
      await person.post(`/invitations/${invitation.id}/resend`).expect(404);
      await person.delete(`/invitations/${invitation.id}`).expect(404);
    }
  });

  it('rejects an id that is not one', async () => {
    const person = await newPerson();
    const res = await person.get('/workspaces/1/members').expect(400);
    expect(codeOf(res)).toBe('request.invalid');
  });
});
