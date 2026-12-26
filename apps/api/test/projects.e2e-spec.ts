import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import {
  deletedPieceSchema,
  errorSchema,
  notificationsPageSchema,
  pieceSchema,
  projectSchema,
  type MovePiece,
  type Piece,
} from '@trazzo/contracts';
import { sql } from 'kysely';
import { DatabaseService } from './../src/database/database.service.js';
import { purgeDeleted } from './../src/projects/purge.js';
import { createTestApp } from './app.js';
import { createPeople, type People, type Person, type Team } from './people.js';

describe('Projects (e2e)', () => {
  let app: INestApplication<Server>;
  let people: People;

  beforeAll(async () => {
    const test = await createTestApp();
    app = test.app;
    people = createPeople(test);
  });
  afterAll(() => app.close());

  const errorOf = (res: { body: unknown }) => errorSchema.parse(res.body);
  const codeOf = (res: { body: unknown }) => errorOf(res).code;

  async function newProject(team: Team, project: object = {}) {
    const res = await team.owner
      .post(`${team.path}/projects`, { name: 'Primavera', ...project })
      .expect(201);
    return projectSchema.parse(res.body);
  }
  const listPieces = async (person: Person, projectId: string) =>
    pieceSchema
      .array()
      .parse(
        (await person.get(`/projects/${projectId}/pieces`).expect(200)).body,
      );
  async function newPiece(team: Team, projectId: string, piece: object = {}) {
    const res = await team.owner
      .post(`/projects/${projectId}/pieces`, {
        pieces: [{ kind: 'copy', title: 'Textos', ...piece }],
      })
      .expect(201);
    return pieceSchema.array().parse(res.body)[0];
  }
  const write = (pieceId: string, text = 'Hola') =>
    people.service((tx) =>
      tx
        .updateTable('app.documents')
        .set({ search_text: text })
        .where('piece_id', '=', pieceId)
        .execute(),
    );
  const move = (person: Person, piece: Piece, to: Partial<MovePiece>) =>
    person.post(`/pieces/${piece.id}/move`, {
      revision: piece.revision,
      status: piece.status,
      afterId: null,
      ...to,
    });
  const moved = async (person: Person, piece: Piece, to: Partial<MovePiece>) =>
    pieceSchema.parse((await move(person, piece, to).expect(200)).body);

  describe('project', () => {
    it('starts with the cover and pieces of its template', async () => {
      const team = await people.newTeam();
      const project = await newProject(team, { template: 'launch' });
      expect(project).toMatchObject({
        name: 'Primavera',
        cover: { key: 'megaphone', background: 'rose' },
        contentLocale: 'es',
        state: 'active',
        budget: null,
        pieces: { draft: 3, in_review: 0, approved: 0, delivered: 0 },
      });
      const pieces = await listPieces(team.owner, project.id);
      expect(pieces.map(({ kind, title }) => [kind, title])).toEqual([
        ['brief', 'Brief'],
        ['copy', 'Textos'],
        ['creative', 'Imágenes'],
      ]);
    });

    it('keeps everything that was chosen', async () => {
      const team = await people.newTeam();
      const editor = await team.join('editor');
      const project = await newProject(team, {
        cover: { key: 'cup', background: 'ink' },
        leadId: editor.id,
        dueOn: '2027-03-03',
        budgetMinor: 2_400_000,
        contentLocale: 'en',
        requiresClientApproval: true,
      });
      expect(project).toMatchObject({
        cover: { key: 'cup', background: 'ink' },
        lead: { id: editor.id, fullName: editor.id },
        dueOn: '2027-03-03',
        budget: { amountMinor: 2_400_000, currency: 'MXN' },
        contentLocale: 'en',
        requiresClientApproval: true,
      });
    });

    it('changes only what is sent, and clears with null', async () => {
      const team = await people.newTeam();
      const before = await newProject(team, {
        dueOn: '2027-03-03',
        budgetMinor: 100,
      });
      const res = await team.owner
        .patch(`/projects/${before.id}`, { name: 'Verano', budgetMinor: null })
        .expect(200);
      expect(projectSchema.parse(res.body)).toEqual({
        ...before,
        name: 'Verano',
        budget: null,
      });
    });

    it('is created once when the request is repeated', async () => {
      const team = await people.newTeam();
      const create = () =>
        team.owner
          .post(`${team.path}/projects`, { name: 'Uno', template: 'identity' })
          .set('Idempotency-Key', team.id);
      const [first, second] = await Promise.all([create(), create()]);
      expect(second.body).toEqual(first.body);
      const list = await team.owner.get(`${team.path}/projects`);
      expect(list.body).toHaveLength(1);
    });

    it.each([
      { name: ' ' },
      { cover: { key: 'dragon', background: 'oat' } },
      { dueOn: '2027-02-30' },
      { budgetMinor: -1 },
      { budgetMinor: 1.5 },
      { template: 'other' },
    ])('rejects %j', async (project) => {
      const team = await people.newTeam();
      await team.owner
        .post(`${team.path}/projects`, { name: 'P', ...project })
        .expect(400);
    });

    it('needs a member in charge', async () => {
      const team = await people.newTeam();
      const stranger = await people.newPerson();
      const project = { name: 'P', leadId: stranger.id };
      const res = await team.owner.post(`${team.path}/projects`, project);
      expect([res.status, codeOf(res)]).toEqual([409, 'member.not_found']);
    });

    it('keeps showing who was in charge after they leave', async () => {
      const team = await people.newTeam();
      const editor = await team.join('editor');
      const { id } = await newProject(team, { leadId: editor.id });
      await editor.delete(`${team.path}/members/${editor.id}`).expect(204);
      const res = await team.owner.patch(`/projects/${id}`, { name: 'Otro' });
      expect(projectSchema.parse(res.body).lead?.fullName).toBe(editor.id);
    });
  });

  describe('archive and delete', () => {
    const states = async (team: Team) =>
      Promise.all(
        ['active', 'archived', 'deleted'].map(
          async (state) =>
            projectSchema
              .array()
              .parse(
                (await team.owner.get(`${team.path}/projects?state=${state}`))
                  .body,
              ).length,
        ),
      );

    it('moves through its states and back', async () => {
      const team = await people.newTeam();
      const { id } = await newProject(team);
      const piece = await newPiece(team, id);
      expect(await states(team)).toEqual([1, 0, 0]);

      await team.owner.post(`/projects/${id}/archive`).expect(200);
      expect(await states(team)).toEqual([0, 1, 0]);
      // It can be read, but not changed.
      expect(await listPieces(team.owner, id)).toHaveLength(1);
      for (const res of [
        await team.owner.patch(`/projects/${id}`, { name: 'X' }),
        await move(team.owner, piece, { status: 'in_review' }),
        await team.owner.delete(`/pieces/${piece.id}`),
      ]) {
        expect([res.status, codeOf(res)]).toEqual([409, 'project.archived']);
      }

      await team.owner.delete(`/projects/${id}`).expect(204);
      expect(await states(team)).toEqual([0, 0, 1]);
      await team.owner.get(`/projects/${id}/pieces`).expect(404);
      await team.owner.get(`/pieces/${piece.id}`).expect(404);

      await team.owner.post(`/projects/${id}/restore`).expect(200);
      expect(await states(team)).toEqual([1, 0, 0]);
      expect(await listPieces(team.owner, id)).toHaveLength(1);
    });

    it('is for the owner only, also in the database', async () => {
      const team = await people.newTeam();
      const editor = await team.join('editor');
      const { id } = await newProject(team);
      await editor.delete(`/projects/${id}`).expect(403);
      const direct = app
        .get(DatabaseService)
        .actAs({ role: 'app_member', profileId: editor.id }, (tx) =>
          tx
            .updateTable('app.projects')
            .set({ deleted_at: new Date() })
            .where('id', '=', id)
            .execute(),
        );
      await expect(direct).rejects.toThrow(/Only owners/);
      await team.owner.delete(`/projects/${id}`).expect(204);
      await editor.post(`/projects/${id}/restore`).expect(403);
    });

    it('is final after 30 days', async () => {
      const team = await people.newTeam();
      const age = async (days: number) => {
        const { id } = await newProject(team, { template: 'identity' });
        await team.owner.delete(`/projects/${id}`).expect(204);
        await people.service((tx) =>
          tx
            .updateTable('app.projects')
            .set({ deleted_at: sql<Date>`now() - ${days} * interval '1 day'` })
            .where('id', '=', id)
            .execute(),
        );
        return id;
      };
      const [recent, old] = [await age(29), await age(31)];
      await purgeDeleted(app.get(DatabaseService));
      await team.owner.get(`/projects/${old}`).expect(404);
      await team.owner.post(`/projects/${recent}/restore`).expect(200);
    });

    it('respects the limit of the free plan', async () => {
      const person = await people.newPerson();
      const [{ id }] = await people.myWorkspaces(person);
      const create = () =>
        person.post(`/workspaces/${id}/projects`, { name: 'P' });
      const results = await Promise.all([1, 2, 3, 4].map(() => create()));
      const statuses = results.map(({ status }) => status);
      expect(statuses.sort()).toEqual([201, 201, 201, 402]);
      const list = await person.get(`/workspaces/${id}/projects`);
      const [first] = projectSchema.array().parse(list.body);

      await person.post(`/projects/${first.id}/archive`).expect(200);
      await create().expect(201);
      const res = await person.post(`/projects/${first.id}/restore`);
      expect(res.status).toBe(402);
      expect(errorOf(res)).toMatchObject({
        code: 'plan.projects_limit',
        details: { plan: 'free', limit: 3 },
      });
    });
  });

  describe('piece', () => {
    it('goes to the end of the drafts with its data', async () => {
      const team = await people.newTeam();
      const { id } = await newProject(team, { template: 'identity' });
      const piece = await newPiece(team, id, {
        assigneeId: team.owner.id,
        startsOn: '2027-01-01',
        dueOn: '2027-01-10',
        costMinor: 50_000,
      });
      expect(piece).toMatchObject({
        status: 'draft',
        assignee: { id: team.owner.id },
        startsOn: '2027-01-01',
        dueOn: '2027-01-10',
        cost: { amountMinor: 50_000, currency: 'MXN' },
        revision: 1,
      });
      const pieces = await listPieces(team.owner, id);
      expect(pieces.at(-1)?.id).toBe(piece.id);
    });

    it('comes with many others, each with what is its own', async () => {
      const team = await people.newTeam();
      const editor = await team.join('editor');
      const { id } = await newProject(team, { template: 'blank' });
      const wanted = Array.from({ length: 50 }, (_, index) => ({
        kind: index % 2 ? 'creative' : 'copy',
        title: `Pieza ${index}`,
        // One of every five.
        ...(index % 5 === 0 && { assigneeId: editor.id, costMinor: index }),
      }));
      const res = await team.owner
        .post(`/projects/${id}/pieces`, { pieces: wanted })
        .expect(201);
      const created = pieceSchema.array().parse(res.body);
      expect(
        created.map(({ kind, title, assignee, cost }) => ({
          kind,
          title,
          ...(assignee && { assigneeId: assignee.id }),
          ...(cost && { costMinor: cost.amountMinor }),
        })),
      ).toEqual(wanted);
      expect(await listPieces(team.owner, id)).toEqual(created);
      await team.owner.get(`/pieces/${created[0].id}/document`).expect(200);

      const told = await editor.get('/me/notifications?limit=50').expect(200);
      const { items } = notificationsPageSchema.parse(told.body);
      expect(items.map(({ entry }) => entry.piece?.id).sort()).toEqual(
        created
          .filter(({ assignee }) => assignee)
          .map((piece) => piece.id)
          .sort(),
      );
    });

    it('does not overwrite a change by someone else', async () => {
      const team = await people.newTeam();
      const editor = await team.join('editor');
      const piece = await newPiece(team, (await newProject(team)).id);
      const rename = (person: Person, title: string) =>
        person.patch(`/pieces/${piece.id}`, { revision: 1, title });
      const results = await Promise.all([
        rename(team.owner, 'A'),
        rename(editor, 'B'),
      ]);
      const [ok] = results.filter(({ status }) => status === 200);
      const [late] = results.filter(({ status }) => status === 409);
      expect(errorOf(late)).toMatchObject({
        code: 'piece.revision_conflict',
        details: { piece: ok.body as object },
      });
    });

    it('cannot start after it is due', async () => {
      const team = await people.newTeam();
      const { id } = await newProject(team);
      const piece = await newPiece(team, id, { dueOn: '2027-01-10' });
      const startsOn = '2027-01-11';
      await team.owner
        .patch(`/pieces/${piece.id}`, { revision: 1, startsOn })
        .expect(400);
      const pieces = [
        { kind: 'copy', title: 'T', startsOn, dueOn: '2027-01-10' },
      ];
      await team.owner.post(`/projects/${id}/pieces`, { pieces }).expect(400);
    });

    it('can be deleted and recovered', async () => {
      const team = await people.newTeam();
      const { id } = await newProject(team);
      const piece = await newPiece(team, id);
      await team.owner.delete(`/pieces/${piece.id}`).expect(204);
      expect(await listPieces(team.owner, id)).toEqual([]);
      const path = `/projects/${id}/deleted-pieces`;
      const deleted = async () =>
        deletedPieceSchema
          .array()
          .parse((await team.owner.get(path).expect(200)).body);
      expect(await deleted()).toMatchObject([
        { id: piece.id, title: piece.title },
      ]);
      const viewer = await team.join('viewer');
      await viewer.get(path).expect(403);
      await team.owner.post(`/pieces/${piece.id}/restore`).expect(200);
      expect(await listPieces(team.owner, id)).toHaveLength(1);
      expect(await deleted()).toEqual([]);
    });
  });

  describe('moving a piece', () => {
    it('follows the states, and signs the approval', async () => {
      const team = await people.newTeam();
      const { id } = await newProject(team);
      let piece = await newPiece(team, id);

      const empty = await move(team.owner, piece, { status: 'in_review' });
      expect([empty.status, codeOf(empty)]).toEqual([409, 'piece.empty']);
      await write(piece.id);
      for (const status of ['approved', 'delivered'] as const) {
        const res = await move(team.owner, piece, { status });
        expect([res.status, codeOf(res)]).toEqual([409, 'piece.invalid_move']);
      }
      for (const status of ['in_review', 'approved', 'delivered'] as const) {
        piece = await moved(team.owner, piece, { status });
        expect(piece.status).toBe(status);
      }
      expect(piece.revision).toBe(4);

      const reviews = () =>
        people.service((tx) =>
          tx
            .selectFrom('app.reviews')
            .where('piece_id', '=', piece.id)
            .select(['actor_profile_id as by', 'decision', 'superseded_at'])
            .execute(),
        );
      const signed = { by: team.owner.id, decision: 'approved' };
      expect(await reviews()).toEqual([{ ...signed, superseded_at: null }]);
      piece = await moved(team.owner, piece, { status: 'draft' });
      expect(await reviews()).toEqual([
        { ...signed, superseded_at: expect.any(Date) as Date },
      ]);
    });

    it('waits for the client when the project asks for it', async () => {
      const team = await people.newTeam();
      const project = await newProject(team, { requiresClientApproval: true });
      let piece = await newPiece(team, project.id);
      await write(piece.id);
      piece = await moved(team.owner, piece, { status: 'in_review' });
      const res = await move(team.owner, piece, { status: 'approved' });
      expect(codeOf(res)).toBe('piece.client_approval_required');
    });

    it('approves only a creative with files, and all its variations', async () => {
      const team = await people.newTeam();
      const { id } = await newProject(team);
      let piece = await newPiece(team, id, { kind: 'creative' });
      const empty = await move(team.owner, piece, { status: 'in_review' });
      expect(codeOf(empty)).toBe('piece.empty');
      const addVariation = (status: string) =>
        people.service(async (tx) => {
          const [file, asset] = [randomUUID(), randomUUID()];
          await sql`insert into app.files (id, workspace_id, storage_path, name, mime_type, size_bytes, status, uploaded_by)
            values (${file}, ${team.id}, 'x', 'x.jpg', 'image/jpeg', 1, ${status}, ${team.owner.id})`.execute(
            tx,
          );
          await sql`insert into app.assets (id, piece_id, name) values (${asset}, ${piece.id}, 'A')`.execute(
            tx,
          );
          await sql`insert into app.asset_versions (asset_id, number, file_id, created_by)
            values (${asset}, 1, ${file}, ${team.owner.id})`.execute(tx);
        });
      await addVariation('uploading');
      const loading = await move(team.owner, piece, { status: 'in_review' });
      expect(codeOf(loading)).toBe('piece.empty');
      await addVariation('ready');
      await addVariation('ready');
      piece = await moved(team.owner, piece, { status: 'in_review' });
      await moved(team.owner, piece, { status: 'approved' });
      const assets = await people.service((tx) =>
        tx
          .selectFrom('app.assets')
          .where('piece_id', '=', piece.id)
          .select('status')
          .execute(),
      );
      const statuses = assets.map(({ status }) => status);
      expect(statuses.sort()).toEqual(['approved', 'approved', 'pending']);
    });

    it('changes the order without touching the others', async () => {
      const team = await people.newTeam();
      const { id } = await newProject(team);
      const [a, b, c] = [
        await newPiece(team, id, { title: 'a' }),
        await newPiece(team, id, { title: 'b' }),
        await newPiece(team, id, { title: 'c' }),
      ];
      const order = async () =>
        (await listPieces(team.owner, id)).map(({ title }) => title).join('');
      expect(await order()).toBe('abc');
      let last = await moved(team.owner, c, { afterId: a.id });
      expect(await order()).toBe('acb');
      last = await moved(team.owner, last, { afterId: null });
      expect(await order()).toBe('cab');
      await moved(team.owner, last, { afterId: b.id });
      expect(await order()).toBe('abc');
    });

    it('never runs out of places between two pieces', async () => {
      const team = await people.newTeam();
      const { id } = await newProject(team);
      const a = await newPiece(team, id, { title: 'a' });
      const b = await newPiece(team, id, { title: 'b' });
      const c = await newPiece(team, id, { title: 'c' });
      await people.service(async (tx) => {
        for (const [piece, position] of [
          [a, 1],
          [b, 1 + Number.EPSILON],
        ] as const) {
          await tx
            .updateTable('app.pieces')
            .set({ position })
            .where('id', '=', piece.id)
            .execute();
        }
      });
      await moved(team.owner, c, { afterId: a.id });
      const titles = (await listPieces(team.owner, id)).map((p) => p.title);
      expect(titles).toEqual(['a', 'c', 'b']);
    });
  });

  it('shows viewers everything but the amounts, and lets them change nothing', async () => {
    const team = await people.newTeam();
    const viewer = await team.join('viewer');
    const project = await newProject(team, { budgetMinor: 100 });
    const piece = await newPiece(team, project.id, { costMinor: 100 });
    const { budget: _budget, ...visible } = project;
    const seen = await viewer.get(`/projects/${project.id}`).expect(200);
    expect(seen.body).toEqual({
      ...visible,
      pieces: { ...visible.pieces, draft: 1 },
    });
    const { cost: _cost, ...withoutCost } = piece;
    expect(await listPieces(viewer, project.id)).toEqual([withoutCost]);

    const rename = { revision: 1, title: 'X' };
    for (const res of [
      await viewer.post(`${team.path}/projects`, { name: 'X' }),
      await viewer.patch(`/projects/${project.id}`, { name: 'X' }),
      await viewer.post(`/projects/${project.id}/archive`),
      await viewer.delete(`/projects/${project.id}`),
      await viewer.patch(`/pieces/${piece.id}`, rename),
      await move(viewer, piece, { status: 'in_review' }),
      await viewer.delete(`/pieces/${piece.id}`),
    ]) {
      expect([res.status, codeOf(res)]).toEqual([403, 'permission.denied']);
    }
  });

  it('does not exist for people from other workspaces', async () => {
    const team = await people.newTeam();
    const stranger = await people.newPerson();
    const { id } = await newProject(team);
    const piece = await newPiece(team, id);
    for (const { status } of [
      await stranger.get(`${team.path}/projects`),
      await stranger.post(`${team.path}/projects`, { name: 'X' }),
      await stranger.get(`/projects/${id}`),
      await stranger.patch(`/projects/${id}`, { name: 'X' }),
      await stranger.delete(`/projects/${id}`),
      await stranger.get(`/projects/${id}/pieces`),
      await stranger.get(`/pieces/${piece.id}`),
      await stranger.patch(`/pieces/${piece.id}`, { revision: 1, title: 'X' }),
      await move(stranger, piece, { status: 'in_review' }),
      await stranger.post(`/pieces/${piece.id}/restore`),
    ]) {
      expect(status).toBe(404);
    }
  });

  it('keeps a history of the project', async () => {
    const team = await people.newTeam();
    const { id } = await newProject(team, { name: 'Secreto' });
    const piece = await newPiece(team, id);
    await write(piece.id);
    const sent = await moved(team.owner, piece, { status: 'in_review' });
    await moved(team.owner, sent, { afterId: null });
    await team.owner.patch(`/projects/${id}`, { budgetMinor: 777 }).expect(200);
    const events = await people.service((tx) =>
      tx
        .selectFrom('app.activity_events')
        .where('project_id', '=', id)
        .orderBy('id')
        .select(['type', 'piece_id', 'data'])
        .execute(),
    );
    expect(events).toEqual([
      { type: 'project.created', piece_id: null, data: {} },
      { type: 'piece.created', piece_id: piece.id, data: {} },
      {
        type: 'piece.moved',
        piece_id: piece.id,
        data: { from: 'draft', to: 'in_review' },
      },
      {
        type: 'project.updated',
        piece_id: null,
        data: { fields: ['budgetMinor'] },
      },
    ]);
  });
});
