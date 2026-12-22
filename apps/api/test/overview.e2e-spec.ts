import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import {
  activityPageSchema,
  homeSchema,
  notificationsPageSchema,
  searchResultsSchema,
  shareLinkSchema,
} from '@trazzo/contracts';
import request from 'supertest';
import { createTestApp } from './app.js';
import { createPeople, type People, type Person, type Team } from './people.js';
import { createPieces, type Pieces } from './pieces.js';

describe('Overview (e2e)', () => {
  let app: INestApplication<Server>;
  let people: People;
  let newPiece: Pieces['newPiece'];

  beforeAll(async () => {
    const test = await createTestApp();
    app = test.app;
    people = createPeople(test);
    ({ newPiece } = createPieces(test.storage));
  });
  afterAll(() => app.close());

  const activity = async (team: Team, query = '', person = team.owner) =>
    activityPageSchema.parse(
      (await person.get(`${team.path}/activity?${query}`).expect(200)).body,
    );
  const notifications = async (person: Person, query = '') =>
    notificationsPageSchema.parse(
      (await person.get(`/me/notifications?${query}`).expect(200)).body,
    );
  const home = async (team: Team, person = team.owner) =>
    homeSchema.parse((await person.get(`${team.path}/home`).expect(200)).body);
  const search = async (team: Team, q: string, person = team.owner) =>
    searchResultsSchema.parse(
      (
        await person
          .get(`${team.path}/search?q=${encodeURIComponent(q)}`)
          .expect(200)
      ).body,
    );

  describe('activity', () => {
    it('tells who did what, the newest first, by pages', async () => {
      const team = await people.newTeam();
      const editor = await team.join('editor');
      const piece = await newPiece(team, 'brief');
      await editor.post(`${piece.path}/threads`, { body: 'Hola' });
      const all = await activity(team);
      expect(all.items.slice(0, 3)).toMatchObject([
        {
          type: 'comment.created',
          actor: { kind: 'person', id: editor.id, fullName: editor.id },
          project: { id: piece.projectId, name: 'P' },
          piece: { id: piece.id, title: 'Post' },
        },
        { type: 'piece.created' },
        { type: 'project.created', piece: null },
      ]);
      const first = await activity(team, 'limit=2');
      const second = await activity(
        team,
        `limit=100&cursor=${first.nextCursor}`,
      );
      expect([...first.items, ...second.items]).toEqual(all.items);
      expect(second.nextCursor).toBeNull();
    });

    it('can be filtered by project, person and client', async () => {
      const team = await people.newTeam();
      const editor = await team.join('editor');
      const [piece] = [await newPiece(team, 'brief'), await newPiece(team)];
      await editor.post(`${piece.path}/threads`, { body: 'Hola' });
      await piece.write(1, 'Uno');
      await piece.move('in_review');
      const res = await team.owner.put(
        `/projects/${piece.projectId}/share-link`,
        {},
      );
      const { token } = shareLinkSchema.parse(res.body);
      const client = (path: string, body: object, cookie = '') =>
        request(app.getHttpServer())
          .post(`/api/v1/shared${path}`)
          .set('Authorization', `Share ${token}`)
          .set('Cookie', cookie)
          .send(body);
      const known = await client('/identity', {
        name: 'Carla',
        email: 'c@cliente.mx',
      });
      const [cookie] = known.headers['set-cookie'] as unknown as string[];
      const review = { decision: 'approved', documentRevision: 2 };
      await client(
        `/pieces/${piece.id}/reviews`,
        review,
        cookie.split(';')[0],
      ).expect(201);

      const types = async (query: string) =>
        (await activity(team, query)).items.map(({ type }) => type);
      expect(await types('actor=client')).toEqual([
        'piece.moved',
        'review.approved',
      ]);
      const [{ actor }] = (await activity(team, 'actor=client')).items;
      expect(actor.fullName).toBe('Carla');
      expect(await types(`profileId=${editor.id}`)).toEqual([
        'comment.created',
        'member.joined',
      ]);
      const inProject = await activity(team, `projectId=${piece.projectId}`);
      expect(
        inProject.items.every(({ project }) => project?.id === piece.projectId),
      ).toBe(true);
    });

    it('names who it was done to', async () => {
      const team = await people.newTeam();
      const editor = await team.join('editor');
      await team.owner
        .patch(`${team.path}/members/${editor.id}`, { role: 'viewer' })
        .expect(204);
      const [entry] = (await activity(team)).items;
      expect(entry).toMatchObject({
        type: 'member.role_changed',
        target: { id: editor.id, fullName: editor.id },
      });
    });
  });

  describe('notifications', () => {
    it('are read one by one or all together', async () => {
      const team = await people.newTeam();
      const viewer = await team.join('viewer');
      const piece = await newPiece(team, 'brief');
      for (const body of ['1', '2', '3']) {
        const mention = { body, mentions: [viewer.id] };
        await team.owner.post(`${piece.path}/threads`, mention).expect(201);
      }
      const { items, unread } = await notifications(viewer);
      expect(unread).toBe(3);
      expect(items[0]).toMatchObject({
        kind: 'mention',
        workspaceId: team.id,
        readAt: null,
        entry: { actor: { id: team.owner.id }, piece: { id: piece.id } },
      });
      const read = (person: Person, body: object) =>
        person.post('/me/notifications/read', body).expect(204);
      const ids = [items[0].id];
      // Nobody reads the notifications of someone else.
      await read(team.owner, { ids });
      expect((await notifications(viewer)).unread).toBe(3);
      await read(viewer, { ids });
      expect((await notifications(viewer)).unread).toBe(2);
      await read(viewer, {});
      const page = await notifications(viewer, 'limit=2');
      expect([page.unread, page.items.length]).toEqual([0, 2]);
      const rest = await notifications(viewer, `cursor=${page.nextCursor}`);
      expect(rest.items).toHaveLength(1);
      await team.owner.delete(`${team.path}/members/${viewer.id}`).expect(204);
      expect((await notifications(viewer)).items).toEqual([]);
    });
  });

  describe('home', () => {
    it('starts empty', async () => {
      const team = await people.newTeam();
      expect(await home(team)).toEqual({
        projects: [],
        toReview: [],
        files: [],
      });
    });

    it('shows what is recent and what waits for a review', async () => {
      const team = await people.newTeam();
      const viewer = await team.join('viewer');
      const piece = await newPiece(team, 'creative', {
        project: { name: 'Uno', budgetMinor: 5 },
      });
      const asset = await piece.add();
      const archived = await newPiece(team, 'copy', {
        project: { name: 'Viejo' },
      });
      await team.owner.post(`/projects/${archived.projectId}/archive`);
      await newPiece(team, 'copy', { project: { name: 'Dos' } });
      await piece.move('in_review');

      const { projects, toReview, files } = await home(team);
      expect(projects.map(({ name }) => name)).toEqual(['Uno', 'Dos']);
      expect(projects[0].budget?.amountMinor).toBe(5);
      expect(toReview).toMatchObject([
        { piece: { id: piece.id }, project: { name: 'Uno' } },
      ]);
      expect(files).toMatchObject([
        { file: asset.versions[0].file, piece: { id: piece.id } },
      ]);
      const seen = await home(team, viewer);
      expect(seen.projects[0]).not.toHaveProperty('budget');
      expect(seen.toReview[0].piece).not.toHaveProperty('cost');
    });
  });

  describe('search', () => {
    it('finds projects, pieces, texts and files', async () => {
      const team = await people.newTeam();
      const project = { name: 'Café Primavera' };
      const brief = await newPiece(team, 'brief', { project });
      const before = 'Antes. '.repeat(30);
      await brief.write(1, `${before}El café se sirve en la mañana.`);
      const creative = await newPiece(team, 'creative', {
        project: { name: 'Otro' },
        piece: { title: 'Taza de CAFÉ' },
      });
      await creative.add();

      const found = await search(team, 'café');
      expect(found.projects.map(({ name }) => name)).toEqual([
        'Café Primavera',
      ]);
      expect(found.pieces.map(({ piece }) => piece.id)).toEqual([
        creative.id,
        brief.id,
      ]);
      expect(found.pieces[0].excerpt).toBeNull();
      expect(found.pieces[1].excerpt).toContain('El café se sirve');
      expect((await search(team, 'post.png')).files).toHaveLength(1);
    });

    it('takes what is written as text, and forgets what was deleted', async () => {
      const team = await people.newTeam();
      const project = { name: '100% real_' };
      const piece = await newPiece(team, 'brief', { project });
      const names = async (q: string) =>
        (await search(team, q)).projects.map(({ name }) => name);
      expect(await names('0% r')).toEqual(['100% real_']);
      expect(await names('%%')).toEqual([]);
      expect(await names('re_l')).toEqual([]);
      await team.owner.delete(`/projects/${piece.projectId}`).expect(204);
      expect(await names('real')).toEqual([]);
      expect((await search(team, 'Post')).pieces).toEqual([]);
      await team.owner.get(`${team.path}/search?q=a`).expect(400);
    });
  });

  it('is closed for people from other workspaces', async () => {
    const team = await people.newTeam();
    const stranger = await people.newPerson();
    for (const path of ['activity', 'home', 'search?q=hola']) {
      await stranger.get(`${team.path}/${path}`).expect(404);
    }
  });
});
