import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import {
  errorSchema,
  reviewSchema,
  sharedPieceDetailSchema,
  sharedProjectSchema,
  shareLinkSchema,
  threadSchema,
} from '@trazzo/contracts';
import request from 'supertest';
import { createTestApp } from './app.js';
import { createPeople, type People, type Team } from './people.js';
import { createPieces, type Pieces } from './pieces.js';

describe('Client link (e2e)', () => {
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

  const share = async (team: Team, projectId: string, link: object = {}) =>
    shareLinkSchema.parse(
      (await team.owner.put(`/projects/${projectId}/share-link`, link)).body,
    );

  /** Someone with the link, in their own browser. */
  function openLink(token: string) {
    let cookie = '';
    const call = (method: 'get' | 'post') => (path: string, body?: object) =>
      request(app.getHttpServer())
        [method](`/api/v1/shared${path}`)
        .set('Authorization', `Share ${token}`)
        .set('Cookie', cookie)
        .send(body);
    const [get, post] = [call('get'), call('post')];
    return {
      get,
      post,
      identify: async (name = 'Carla') => {
        const identity = { name, email: 'Carla@Cliente.mx' };
        const res = await post('/identity', identity).expect(204);
        const [header] = res.headers['set-cookie'] as unknown as string[];
        cookie = header.split(';')[0];
        return header;
      },
      project: async () =>
        sharedProjectSchema.parse((await get('/project').expect(200)).body),
      piece: async (id: string) =>
        sharedPieceDetailSchema.parse(
          (await get(`/pieces/${id}`).expect(200)).body,
        ),
    };
  }

  /** A creative in review, seen by a client who already said who they are. */
  async function reviewing(project: object = {}) {
    const team = await people.newTeam();
    const piece = await newPiece(team, 'creative', { project });
    const asset = await piece.add();
    await piece.move('in_review');
    const { token } = await share(team, piece.projectId);
    const client = openLink(token);
    await client.identify();
    return { team, piece, asset, client, token };
  }

  describe('the link', () => {
    it('is one per project, the same until it is revoked', async () => {
      const team = await people.newTeam();
      const { projectId } = await newPiece(team);
      const path = `/projects/${projectId}/share-link`;
      await team.owner.get(path).expect(404);
      const first = await share(team, projectId);
      expect(first).toMatchObject({ locale: 'es', expiresAt: null });
      const expiresAt = '2099-01-01T06:00:00.000Z';
      const changed = await share(team, projectId, { locale: 'en', expiresAt });
      expect(changed).toEqual({ ...first, locale: 'en', expiresAt });

      await openLink(first.token).get('/project').expect(200);
      await team.owner.delete(path).expect(204);
      const dead = await openLink(first.token).get('/project');
      expect(codeOf(dead)).toEqual([404, 'share.unavailable']);
      const second = await share(team, projectId);
      expect(second.token).not.toBe(first.token);
    });

    it('does not open expired, altered, or for a deleted project', async () => {
      const team = await people.newTeam();
      const { projectId } = await newPiece(team);
      const { token } = await share(team, projectId);
      const opens = async (value: string) =>
        (await openLink(value).get('/project')).status;
      const altered = (token.startsWith('A') ? 'B' : 'A') + token.slice(1);
      expect(await opens(altered)).toBe(404);
      expect(await opens('x')).toBe(404);
      expect(await opens(token)).toBe(200);
      await share(team, projectId, { expiresAt: '2020-01-01T00:00:00Z' });
      expect(await opens(token)).toBe(404);
      await share(team, projectId, { expiresAt: null });
      expect(await opens(token)).toBe(200);
      await team.owner.delete(`/projects/${projectId}`).expect(204);
      expect(await opens(token)).toBe(404);
    });

    it('is handled by editors, not by viewers or strangers', async () => {
      const team = await people.newTeam();
      const viewer = await team.join('viewer');
      const stranger = await people.newPerson();
      const { projectId } = await newPiece(team);
      await share(team, projectId);
      const path = `/projects/${projectId}/share-link`;
      for (const [person, status] of [
        [viewer, 403],
        [stranger, 404],
      ] as const) {
        await person.get(path).expect(status);
        await person.put(path, {}).expect(status);
        await person.delete(path).expect(status);
      }
    });
  });

  describe('the client', () => {
    it('sees what is ready, and nothing internal', async () => {
      const project = { name: 'Primavera', budgetMinor: 777 };
      const { team, piece, client } = await reviewing(project);
      await team.owner
        .post(`/projects/${piece.projectId}/pieces`, {
          pieces: [{ kind: 'copy', title: 'Borrador', costMinor: 777 }],
        })
        .expect(201);
      await team.owner.post(`${piece.path}/threads`, { body: 'Interno' });
      await team.owner.post(`${piece.path}/threads`, {
        body: 'Para ti',
        visibility: 'shared',
      });

      const shared = await client.project();
      expect(shared).toMatchObject({
        name: 'Primavera',
        client: { name: 'Carla', email: 'carla@cliente.mx' },
        pieces: [{ id: piece.id, status: 'in_review' }],
      });
      expect(JSON.stringify(shared)).not.toContain('777');
      const { threads, assets } = await client.piece(piece.id);
      expect(threads.map(({ comments }) => comments[0].body)).toEqual([
        'Para ti',
      ]);
      const fileId = assets[0].versions[0].file.id;
      await client.get(`/files/${fileId}/url`).expect(200);
    });

    it('sees the images inside a text, only of its own project', async () => {
      const team = await people.newTeam();
      const brief = await newPiece(team, 'brief');
      const other = await newPiece(team);
      const { projectId } = brief;
      const inside = await readyFile(team, { projectId });
      const unused = await readyFile(team, { projectId });
      const foreign = await readyFile(team, { projectId: other.projectId });
      const image = (fileId: string) => ({ type: 'image', attrs: { fileId } });
      const content = {
        type: 'doc',
        content: [
          { type: 'blockquote', content: [image(inside)] },
          image(foreign),
          image('nothing'),
        ],
      };
      await team.owner
        .put(`${brief.path}/document`, { revision: 1, content })
        .expect(200);
      const client = openLink((await share(team, projectId)).token);
      const see = async (id: string) =>
        (await client.get(`/files/${id}/url`)).status;
      // Still a draft.
      expect(await see(inside)).toBe(404);
      await brief.move('in_review');
      expect(await see(inside)).toBe(200);
      expect(await see(unused)).toBe(404);
      expect(await see(foreign)).toBe(404);
    });

    it('cannot reach drafts or other projects', async () => {
      const { team, client } = await reviewing();
      const draft = await newPiece(team);
      const other = await newPiece(team);
      const { versions } = await other.add();
      await other.move('in_review');
      for (const { id } of [draft, other]) {
        await client.get(`/pieces/${id}`).expect(404);
        await client.post(`/pieces/${id}/threads`, { body: 'X' }).expect(404);
      }
      await client.get(`/files/${versions[0].file.id}/url`).expect(404);
      const thread = threadSchema.parse(
        (
          await team.owner.post(`${other.path}/threads`, {
            body: 'X',
            visibility: 'shared',
          })
        ).body,
      );
      await client
        .post(`/threads/${thread.id}/comments`, { body: 'X' })
        .expect(404);
    });

    it('says who they are before writing, once per link', async () => {
      const team = await people.newTeam();
      const piece = await newPiece(team);
      await piece.add();
      await piece.move('in_review');
      const { token } = await share(team, piece.projectId);
      const client = openLink(token);
      const comment = () =>
        client.post(`/pieces/${piece.id}/threads`, { body: 'Hola' });
      expect(codeOf(await comment())).toEqual([403, 'share.identity_required']);
      const cookie = await client.identify();
      expect(cookie).toMatch(/HttpOnly; Secure; SameSite=Strict/);
      await comment().expect(201);

      // The name given in one link says nothing in another.
      const other = await newPiece(team);
      const link = await share(team, other.projectId);
      const res = await request(app.getHttpServer())
        .get('/api/v1/shared/project')
        .set('Authorization', `Share ${link.token}`)
        .set('Cookie', cookie.split(';')[0]);
      expect(sharedProjectSchema.parse(res.body).client).toBeNull();
    });

    it('comments and is answered, all signed', async () => {
      const { team, piece, client } = await reviewing();
      const res = await client
        .post(`/pieces/${piece.id}/threads`, { body: '¿Más grande?' })
        .expect(201);
      const [{ id }] = sharedPieceDetailSchema.parse(res.body).threads;
      await team.owner
        .post(`/threads/${id}/comments`, { body: 'Claro' })
        .expect(201);
      await client.post(`/threads/${id}/comments`, { body: 'Va' }).expect(201);
      const [thread] = (await client.piece(piece.id)).threads;
      expect(
        thread.comments.map(({ author, body }) => [author.fullName, body]),
      ).toEqual([
        ['Carla', '¿Más grande?'],
        [team.owner.id, 'Claro'],
        ['Carla', 'Va'],
      ]);
      const notices = await people.service((tx) =>
        tx
          .selectFrom('app.notifications')
          .where('profile_id', '=', team.owner.id)
          .select('kind')
          .execute(),
      );
      expect(notices).toEqual([{ kind: 'reply' }, { kind: 'reply' }]);
    });

    it('closes the piece that was waiting for them', async () => {
      const project = { requiresClientApproval: true };
      const { team, piece, asset, client } = await reviewing(project);
      const res = await client
        .post(`/pieces/${piece.id}/reviews`, {
          decision: 'approved',
          assetVersionId: asset.versions[0].id,
        })
        .expect(201);
      expect(sharedPieceDetailSchema.parse(res.body).piece.status).toBe(
        'approved',
      );
      const signed = reviewSchema
        .array()
        .parse((await team.owner.get(`${piece.path}/reviews`)).body);
      expect(signed).toMatchObject([
        { author: { kind: 'client', fullName: 'Carla' }, current: true },
      ]);
      const again = await client.post(`/pieces/${piece.id}/reviews`, {
        decision: 'approved',
        assetVersionId: asset.versions[0].id,
      });
      expect(codeOf(again)).toEqual([409, 'piece.not_in_review']);
    });

    it('approves a text as it was when they read it', async () => {
      const team = await people.newTeam();
      const piece = await newPiece(team, 'copy');
      await piece.write(1, 'Uno');
      await piece.move('in_review');
      const { token } = await share(team, piece.projectId);
      const client = openLink(token);
      await client.identify();
      const seen = (await client.piece(piece.id)).document!;
      await piece.write(2, 'Dos');
      const approve = (documentRevision: number) =>
        client.post(`/pieces/${piece.id}/reviews`, {
          decision: 'approved',
          documentRevision,
        });
      const late = await approve(seen.revision);
      expect(codeOf(late)).toEqual([409, 'review.outdated']);
      await approve(3).expect(201);
      expect((await piece.read()).status).toBe('approved');
    });

    it('asks for changes, and the team sees what', async () => {
      const { team, piece, asset, client } = await reviewing();
      const res = await client
        .post(`/pieces/${piece.id}/reviews`, {
          decision: 'changes_requested',
          assetVersionId: asset.versions[0].id,
          comment: 'Otro color',
        })
        .expect(201);
      // It went back to the drafts, so there is nothing to show.
      expect(res.body).toEqual({});
      expect((await piece.read()).status).toBe('draft');
      const [thread] = threadSchema
        .array()
        .parse((await team.owner.get(`${piece.path}/threads`)).body);
      expect(thread).toMatchObject({
        visibility: 'shared',
        comments: [{ author: { fullName: 'Carla' }, body: 'Otro color' }],
      });
    });

    it('can read an archived project, but not write', async () => {
      const { team, piece, client } = await reviewing();
      await team.owner.post(`/projects/${piece.projectId}/archive`).expect(200);
      expect((await client.project()).archived).toBe(true);
      const comment = { body: 'X' };
      const res = await client.post(`/pieces/${piece.id}/threads`, comment);
      expect(codeOf(res)).toEqual([409, 'project.archived']);
    });

    it('has no access to the routes of the team, nor the other way', async () => {
      const { team, piece, token } = await reviewing();
      await request(app.getHttpServer())
        .get(`/api/v1/projects/${piece.projectId}`)
        .set('Authorization', `Share ${token}`)
        .expect(401);
      await team.owner.get('/shared/project').expect(404);
    });
  });
});
