import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  activityPageSchema,
  assetSchema,
  conversationSchema,
  demoSchema,
  documentSchema,
  homeSchema,
  meSchema,
  notificationsPageSchema,
  pieceSchema,
  projectSchema,
  sharedProjectSchema,
  usageSchema,
} from '@trazzo/contracts';
import { sql } from 'kysely';
import request from 'supertest';
import { DatabaseService } from './../src/database/database.service.js';
import { cleanDemos } from './../src/demo/clean-demos.js';
import { fillWorkspace } from './../src/demo/fill-workspace.js';
import { PORTFOLIO } from './../src/demo/portfolio-content.js';
import {
  findImage,
  imagePath,
  IMAGES,
} from './../src/demo/portfolio-images.js';
import { createTestApp } from './app.js';
import { createPeople, type People } from './people.js';

describe('Demo (e2e)', () => {
  let test: Awaited<ReturnType<typeof createTestApp>>;
  let people: People;
  // Each test comes from its own address, so they do not share the limit.
  let address = 0;

  beforeAll(async () => {
    test = await createTestApp();
    test.app.set('trust proxy', 1);
    people = createPeople(test);
  });
  beforeEach(() => void address++);
  afterAll(() => test.app.close());

  const enter = (
    visitor: Awaited<ReturnType<typeof newVisitor>>,
    locale = 'es',
  ) =>
    visitor
      .post('/demo', { locale })
      .set('X-Forwarded-For', `10.0.0.${address}`);
  async function newVisitor() {
    const visitor = await people.newPerson({ anonymous: true });
    await people.service((tx) =>
      sql`insert into auth.users (id, is_anonymous) values (${visitor.id}, true)`.execute(
        tx,
      ),
    );
    return visitor;
  }
  async function newDemo(locale?: 'es' | 'en') {
    const visitor = await newVisitor();
    const res = await enter(visitor, locale).expect(200);
    return { visitor, ...demoSchema.parse(res.body) };
  }

  it('opens a workspace full of work', async () => {
    const { visitor, workspaceId, projectId } = await newDemo();
    const me = meSchema.parse((await visitor.get('/me').expect(200)).body);
    expect(me.profile).toMatchObject({ fullName: 'Inés Robles', locale: 'es' });
    expect(me.workspaces).toHaveLength(1);
    expect(me.workspaces[0].demoExpiresAt).not.toBeNull();

    const path = `/workspaces/${workspaceId}`;
    const projects = projectSchema
      .array()
      .parse((await visitor.get(`${path}/projects`)).body);
    expect(projects.map(({ name }) => name)).toEqual([
      'Lanzamiento de primavera',
      'Guía de regalos',
      'Identidad Estudio Nopal',
    ]);
    expect(projects[0].pieces).toEqual({
      draft: 2,
      in_review: 2,
      approved: 2,
      delivered: 1,
    });

    // Everything opens as if the team had made it.
    const list = await visitor.get(`/projects/${projectId}/pieces`).expect(200);
    for (const piece of pieceSchema.array().parse(list.body)) {
      if (piece.kind === 'brief' || piece.kind === 'copy') {
        const res = await visitor.get(`/pieces/${piece.id}/document`);
        documentSchema.parse(res.body);
      } else {
        const res = await visitor.get(`/pieces/${piece.id}/assets`);
        assetSchema.array().parse(res.body);
      }
      await visitor.get(`/pieces/${piece.id}/threads`).expect(200);
    }
    const chats = await visitor.get(`/projects/${projectId}/conversations`);
    expect(conversationSchema.array().parse(chats.body)).toHaveLength(1);
    const notes = await visitor.get('/me/notifications').expect(200);
    expect(notificationsPageSchema.parse(notes.body).items).toHaveLength(3);
    for (const page of ['activity', 'assets', 'briefs', 'brand-kits']) {
      await visitor.get(`${path}/${page}`).expect(200);
    }
    const { items } = activityPageSchema.parse(
      (await visitor.get(`${path}/activity`)).body,
    );
    const dates = items.map(({ createdAt }) => createdAt);
    expect(dates).toEqual([...dates].sort().reverse());
    const home = homeSchema.parse((await visitor.get(`${path}/home`)).body);
    expect(home.projects.map(({ name }) => name)).toEqual(
      projects.map(({ name }) => name),
    );
    const usage = await visitor.get(`${path}/usage`).expect(200);
    expect(usageSchema.parse(usage.body)).toMatchObject({
      plan: 'team',
      people: { used: 6 },
      storage: { limitBytes: 20 * 1024 * 1024 },
      credits: { left: 60 },
    });
  });

  it('fills the one that is published, with shared photos', async () => {
    const visitor = await newVisitor();
    const { workspaceId } = await people.service((tx) =>
      fillWorkspace(tx, {
        ownerId: visitor.id,
        locale: 'en',
        demo: { content: PORTFOLIO, image: findImage },
      }),
    );
    const path = `/workspaces/${workspaceId}`;
    const projects = projectSchema
      .array()
      .parse((await visitor.get(`${path}/projects`).expect(200)).body);
    // The newest goes first.
    expect(projects.map(({ name }) => name)).toEqual(
      [...PORTFOLIO.projects]
        .sort((a, b) => a.age! - b.age!)
        .map(({ name }) => name),
    );
    const kits = await visitor.get(`${path}/brand-kits`).expect(200);
    expect(kits.body).toHaveLength(3);
    const me = meSchema.parse((await visitor.get('/me').expect(200)).body);
    expect(me.profile.photo).toBe('person-maya.jpg');

    await visitor.delete('/me/photo').expect(200);
    const queued = await people.service((tx) =>
      tx.selectFrom('app.deleted_files').selectAll().execute(),
    );
    expect(queued).toEqual([]);
  });

  it('shows the side of the client, in the chosen language', async () => {
    const { clientToken } = await newDemo('en');
    const res = await request(test.app.getHttpServer())
      .get('/api/v1/shared/project')
      .set('Authorization', `Share ${clientToken}`)
      .expect(200);
    const project = sharedProjectSchema.parse(res.body);
    expect(project).toMatchObject({ name: 'Spring launch' });
    expect(JSON.stringify(project)).not.toContain('Kit de prensa');
  });

  it('gives each visit its own copy, and only one', async () => {
    const visitor = await newVisitor();
    const [one, two] = await Promise.all([enter(visitor), enter(visitor)]);
    expect(two.body).toEqual(one.body);
    const other = await newDemo();
    const { workspaceId, projectId } = demoSchema.parse(one.body);
    expect(other.workspaceId).not.toBe(workspaceId);
    await visitor.patch(`/projects/${projectId}`, { name: 'Mío' }).expect(200);
    await other.visitor.get(`/projects/${projectId}`).expect(404);
  });

  it('is only for visitors, and they stay in it', async () => {
    const person = await people.newPerson();
    const denied = await enter(person).expect(403);
    expect(denied.body).toMatchObject({ code: 'demo.only_visitors' });

    const visitor = await newVisitor();
    await visitor.get('/me').expect(401);
    const limited = await visitor.post('/workspaces', { name: 'A' });
    expect([limited.status, limited.body]).toMatchObject([
      403,
      { code: 'demo.limited' },
    ]);
  });

  it('limits how many each address opens', async () => {
    // Coming back also counts, and does not fill another workspace.
    const visitor = await newVisitor();
    for (let i = 0; i < 100; i++) await enter(visitor).expect(200);
    const res = await enter(await newVisitor()).expect(429);
    expect(res.body).toMatchObject({ code: 'request.rate_limited' });
    expect(res.headers).toHaveProperty('retry-after');
    address++;
    await enter(await newVisitor()).expect(200);
  }, 20_000);

  it('disappears after a day, with its visitor but not its images', async () => {
    const old = await newDemo();
    const recent = await newDemo();
    const lurker = await newVisitor();
    const person = await people.newPerson();
    await person.get('/me').expect(200);
    await old.visitor
      .post(`/workspaces/${old.workspaceId}/projects`, { name: 'Otro' })
      .set('Idempotency-Key', 'one')
      .expect(201);
    await people.service(async (tx) => {
      await sql`insert into auth.users (id) values (${person.id})`.execute(tx);
      await sql`update auth.users set created_at = now() - interval '25 hours'`.execute(
        tx,
      );
      await tx
        .updateTable('app.workspaces')
        .set({ demo_expires_at: sql<Date>`now() - interval '1 minute'` })
        .where('id', '=', old.workspaceId)
        .execute();
    });
    const database = test.app.get(DatabaseService);
    await cleanDemos(database);
    await cleanDemos(database);

    const left = await people.service(async (tx) => {
      const { rows } = await sql<{ id: string }>`
        select id from auth.users where id in
          (${old.visitor.id}, ${recent.visitor.id}, ${lurker.id}, ${person.id})
      `.execute(tx);
      const queued = await tx
        .selectFrom('app.deleted_files')
        .selectAll()
        .execute();
      const profile = await tx
        .selectFrom('app.profiles')
        .where('id', '=', old.visitor.id)
        .select('id')
        .execute();
      return { users: rows.map(({ id }) => id), queued, profile };
    });
    expect(left.users.sort()).toEqual([recent.visitor.id, person.id].sort());
    expect(left).toMatchObject({ queued: [], profile: [] });
    await recent.visitor.get(`/projects/${recent.projectId}`).expect(200);
    // Whoever still has the page open can start again.
    await enter(old.visitor).expect(200);
  });

  it('has the images it announces', () => {
    const file = (name: string) =>
      readFileSync(
        join(import.meta.dirname, '..', imagePath(name).replace(/^demo\//, '')),
      );
    for (const [name, [width, height, bytes]] of Object.entries(IMAGES)) {
      const data = file(name);
      expect(data).toHaveLength(bytes);
      // The block of a JPEG that has its size.
      const size = Buffer.alloc(4);
      size.writeUInt16BE(height, 0);
      size.writeUInt16BE(width, 2);
      expect(data.includes(size)).toBe(true);
    }
    const used = [
      ...Object.values(PORTFOLIO.kits).map(({ logo }) => logo),
      ...PORTFOLIO.projects.flatMap(({ photo, pieces }) => [
        photo,
        ...pieces.flatMap(({ assets = [] }) => assets.map((a) => a.image)),
      ]),
    ].filter((name) => name !== undefined);
    expect(Object.keys(IMAGES).sort()).toEqual([...new Set(used)].sort());
    const { owner, team } = PORTFOLIO;
    for (const { photo } of [owner, ...Object.values(team)])
      expect(file(photo!.split('/')[2].replace('.jpg', ''))).toBeTruthy();
  });
});
