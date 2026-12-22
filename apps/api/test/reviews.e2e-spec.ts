import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { errorSchema, reviewSchema, threadSchema } from '@trazzo/contracts';
import { createTestApp } from './app.js';
import { createPeople, type People, type Person } from './people.js';
import { createPieces, type Pieces } from './pieces.js';

describe('Reviews (e2e)', () => {
  let app: INestApplication<Server>;
  let people: People;
  let newPiece: Pieces['newPiece'];
  let readyFile: Pieces['readyFile'];

  beforeAll(async () => {
    const test = await createTestApp();
    app = test.app;
    people = createPeople(test);
    ({ newPiece, readyFile } = createPieces(test.storage));
  });
  afterAll(() => app.close());

  const codeOf = (res: { status: number; body: unknown }) => [
    res.status,
    errorSchema.parse(res.body).code,
  ];
  const comment = async (
    person: Person,
    piece: { path: string },
    thread: object = {},
  ) => {
    const body = { body: 'Hola', ...thread };
    const res = await person.post(`${piece.path}/threads`, body).expect(201);
    return threadSchema.parse(res.body);
  };
  const threads = async (person: Person, piece: { path: string }) =>
    threadSchema
      .array()
      .parse((await person.get(`${piece.path}/threads`).expect(200)).body);
  const reviews = async (person: Person, piece: { path: string }) =>
    reviewSchema
      .array()
      .parse((await person.get(`${piece.path}/reviews`).expect(200)).body);
  /** Reasons why each person was told something, in order. */
  const notified = (person: Person) =>
    people.service(async (tx) => {
      const rows = await tx
        .selectFrom('app.notifications')
        .where('profile_id', '=', person.id)
        .orderBy('event_id')
        .select('kind')
        .execute();
      return rows.map(({ kind }) => kind);
    });

  describe('comments', () => {
    it('make a conversation that can be resolved', async () => {
      const team = await people.newTeam();
      const viewer = await team.join('viewer');
      const piece = await newPiece(team);
      const { id, comments } = await comment(viewer, piece);
      expect(comments[0]).toMatchObject({
        author: { kind: 'person', id: viewer.id },
        body: 'Hola',
        editedAt: null,
      });
      await team.owner
        .post(`/threads/${id}/comments`, { body: 'Va' })
        .expect(201);
      const resolve = (person: Person, resolved: boolean) =>
        person.patch(`/threads/${id}`, { resolved });
      await resolve(viewer, true).expect(403);
      await resolve(team.owner, true).expect(200);
      const [resolved] = await threads(viewer, piece);
      expect(resolved.resolvedAt).not.toBeNull();
      expect(resolved.comments.map(({ body }) => body)).toEqual(['Hola', 'Va']);
      const res = await resolve(team.owner, false).expect(200);
      expect(threadSchema.parse(res.body).resolvedAt).toBeNull();
    });

    it('are changed and deleted only by their author', async () => {
      const team = await people.newTeam();
      const viewer = await team.join('viewer');
      const piece = await newPiece(team);
      const thread = await comment(viewer, piece);
      const path = `/comments/${thread.comments[0].id}`;
      await team.owner.patch(path, { body: 'X' }).expect(403);
      await team.owner.delete(path).expect(403);
      await viewer.patch(path, { body: 'Mejor' }).expect(200);
      const [edited] = (await threads(team.owner, piece))[0].comments;
      expect(edited.body).toBe('Mejor');
      expect(edited.editedAt).not.toBeNull();
      await viewer.delete(path).expect(204);
      // Its place in the conversation stays.
      const [deleted] = (await threads(team.owner, piece))[0].comments;
      expect(deleted.body).toBeNull();
      const again = await viewer.patch(path, { body: 'X' });
      expect(codeOf(again)).toEqual([409, 'comment.deleted']);
    });

    it('stay on a point of an image', async () => {
      const team = await people.newTeam();
      const piece = await newPiece(team);
      const other = await newPiece(team);
      const { versions } = await piece.add();
      const anchor = {
        type: 'point',
        assetVersionId: versions[0].id,
        x: 0.25,
        y: 1,
      };
      expect((await comment(team.owner, piece, { anchor })).anchor).toEqual(
        anchor,
      );
      const foreign = { body: 'X', anchor };
      await team.owner.post(`${other.path}/threads`, foreign).expect(404);
      const outside = { body: 'X', anchor: { ...anchor, x: 1.1 } };
      await team.owner.post(`${piece.path}/threads`, outside).expect(400);
    });

    it('follow the text they are about', async () => {
      const team = await people.newTeam();
      const viewer = await team.join('viewer');
      const piece = await newPiece(team, 'brief');
      await piece.write(1, 'Hola mundo grande');
      // Even while someone else is writing.
      const anchor = { type: 'text', quote: 'mundo', start: 5 };
      await comment(viewer, piece, { anchor });
      const place = async () => (await threads(viewer, piece))[0].anchor;
      expect(await place()).toEqual({ ...anchor, end: 10 });
      await piece.write(2, 'Hola, querido mundo grande');
      expect(await place()).toEqual({ ...anchor, start: 14, end: 19 });
      await piece.write(3, 'Hola grande');
      expect(await place()).toEqual({ ...anchor, start: null, end: null });

      const gone = { body: 'X', anchor };
      const res = await viewer.post(`${piece.path}/threads`, gone);
      expect(codeOf(res)).toEqual([409, 'thread.text_changed']);
    });

    it('are closed when the project is archived', async () => {
      const team = await people.newTeam();
      const piece = await newPiece(team);
      const { id } = await comment(team.owner, piece);
      await team.owner.post(`/projects/${piece.projectId}/archive`);
      for (const res of [
        await team.owner.post(`${piece.path}/threads`, { body: 'X' }),
        await team.owner.post(`/threads/${id}/comments`, { body: 'X' }),
      ]) {
        expect(codeOf(res)).toEqual([409, 'project.archived']);
      }
      expect(await threads(team.owner, piece)).toHaveLength(1);
    });
  });

  describe('decisions', () => {
    it('wait for every variation, and keep what was approved', async () => {
      const team = await people.newTeam();
      const editor = await team.join('editor');
      const piece = await newPiece(team);
      const [a, b] = [await piece.add('A'), await piece.add('B')];
      await piece.move('in_review');
      const review = (assetVersionId: string, decision = 'approved') =>
        editor.post(`${piece.path}/reviews`, {
          assetVersionId,
          decision,
          comment: decision === 'approved' ? undefined : 'Más grande',
        });
      await review(a.versions[0].id).expect(201);
      expect((await piece.read()).status).toBe('in_review');
      await review(b.versions[0].id, 'changes_requested').expect(201);
      expect((await piece.read()).status).toBe('draft');
      const statuses = async () =>
        (await piece.assets()).map(({ status }) => status);
      expect(await statuses()).toEqual(['approved', 'changes_requested']);
      const [latest] = await reviews(team.owner, piece);
      const [thread] = await threads(team.owner, piece);
      expect(latest).toMatchObject({
        decision: 'changes_requested',
        author: { id: editor.id },
        threadId: thread.id,
        current: true,
      });
      expect(thread.comments[0].body).toBe('Más grande');

      await piece.move('in_review');
      expect(await statuses()).toEqual(['approved', 'pending']);
      await review(b.versions[0].id).expect(201);
      expect((await piece.read()).status).toBe('approved');
      const all = await reviews(team.owner, piece);
      expect(all.map(({ current }) => current)).toEqual([true, false, true]);
    });

    it('are about the version that was seen', async () => {
      const team = await people.newTeam();
      const creative = await newPiece(team);
      const asset = await creative.add();
      await creative.move('in_review');
      await team.owner
        .post(`/assets/${asset.id}/versions`, { fileId: await readyFile(team) })
        .expect(201);
      const old = await team.owner.post(`${creative.path}/reviews`, {
        decision: 'approved',
        assetVersionId: asset.versions[0].id,
      });
      expect(codeOf(old)).toEqual([409, 'review.outdated']);

      const brief = await newPiece(team, 'brief');
      await brief.write(1, 'Uno');
      await brief.move('in_review');
      await brief.write(2, 'Dos');
      const approve = (documentRevision: number) =>
        team.owner.post(`${brief.path}/reviews`, {
          decision: 'approved',
          documentRevision,
        });
      expect(codeOf(await approve(2))).toEqual([409, 'review.outdated']);
      await approve(3).expect(201);
      expect((await brief.read()).status).toBe('approved');
      expect(codeOf(await approve(3))).toEqual([409, 'piece.not_in_review']);
    });

    it('need to say what to change', async () => {
      const team = await people.newTeam();
      const piece = await newPiece(team, 'brief');
      await piece.write(1, 'Uno');
      await piece.move('in_review');
      const review = { decision: 'changes_requested', documentRevision: 2 };
      await team.owner.post(`${piece.path}/reviews`, review).expect(400);
      const comment = 'Más corto';
      await team.owner
        .post(`${piece.path}/reviews`, { ...review, comment })
        .expect(201);
      expect((await piece.read()).status).toBe('draft');
    });

    it('of the team do not close what waits for the client', async () => {
      const team = await people.newTeam();
      const project = { requiresClientApproval: true };
      const piece = await newPiece(team, 'creative', { project });
      const { versions } = await piece.add();
      await piece.move('in_review');
      await team.owner
        .post(`${piece.path}/reviews`, {
          decision: 'approved',
          assetVersionId: versions[0].id,
        })
        .expect(201);
      expect((await piece.read()).status).toBe('in_review');
      expect((await piece.assets())[0].status).toBe('pending');
      expect(await reviews(team.owner, piece)).toHaveLength(1);
    });
  });

  describe('notifications', () => {
    it('reach who they are about, once and never the author', async () => {
      const team = await people.newTeam();
      const ana = await team.join('editor');
      const bruno = await team.join('viewer');
      const outsider = await people.newPerson();
      const piece = await newPiece(team, 'brief', {
        piece: { assigneeId: ana.id },
      });
      expect(await notified(ana)).toEqual(['assignment']);
      const { id } = await comment(team.owner, piece, {
        mentions: [ana.id, bruno.id, team.owner.id],
      });
      // Ana is in charge and mentioned: she hears about it once.
      expect(await notified(ana)).toEqual(['assignment', 'mention']);
      expect(await notified(bruno)).toEqual(['mention']);
      expect(await notified(team.owner)).toEqual([]);

      await bruno.post(`/threads/${id}/comments`, { body: 'Va' }).expect(201);
      expect(await notified(team.owner)).toEqual(['reply']);
      expect(await notified(bruno)).toEqual(['mention']);

      const stranger = { body: 'X', mentions: [outsider.id] };
      const res = await bruno.post(`/threads/${id}/comments`, stranger);
      expect(codeOf(res)).toEqual([409, 'member.not_found']);
    });

    it('tell the lead about a review, and the author about its result', async () => {
      const team = await people.newTeam();
      const lead = await team.join('editor');
      const project = { leadId: lead.id };
      const piece = await newPiece(team, 'brief', { project });
      await piece.write(1, 'Uno');
      await piece.move('in_review');
      expect(await notified(lead)).toEqual(['review']);
      await lead
        .post(`${piece.path}/reviews`, {
          decision: 'approved',
          documentRevision: 2,
        })
        .expect(201);
      expect(await notified(team.owner)).toEqual(['review']);
    });
  });

  it('is closed for strangers, and viewers do not decide', async () => {
    const team = await people.newTeam();
    const viewer = await team.join('viewer');
    const stranger = await people.newPerson();
    const piece = await newPiece(team, 'brief');
    const thread = await comment(team.owner, piece);
    const [{ id }] = thread.comments;
    const review = { decision: 'approved', documentRevision: 1 };
    const statuses = async (person: Person) => [
      (await person.get(`${piece.path}/threads`)).status,
      (await person.get(`${piece.path}/reviews`)).status,
      (await person.post(`${piece.path}/reviews`, review)).status,
      (await person.patch(`/threads/${thread.id}`, { resolved: true })).status,
      (await person.patch(`/comments/${id}`, { body: 'X' })).status,
      (await person.post(`/threads/${thread.id}/comments`, { body: 'X' }))
        .status,
      (await person.post(`${piece.path}/threads`, { body: 'X' })).status,
    ];
    expect(await statuses(viewer)).toEqual([200, 200, 403, 403, 403, 201, 201]);
    expect(await statuses(stranger)).toEqual(Array(7).fill(404));
  });
});
