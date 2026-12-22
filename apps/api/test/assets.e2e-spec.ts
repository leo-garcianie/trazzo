import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import {
  assetSchema,
  creativesPageSchema,
  errorSchema,
  fileUrlSchema,
  pieceSchema,
  projectSchema,
  uploadSchema,
  type CreateFile,
} from '@trazzo/contracts';
import { sql } from 'kysely';
import { DatabaseService } from './../src/database/database.service.js';
import { cleanFiles } from './../src/files/clean-files.js';
import { purgeDeleted } from './../src/projects/purge.js';
import { createTestApp } from './app.js';
import { createPeople, type People, type Person, type Team } from './people.js';
import type { FakeStorage } from './storage.js';

const PNG = Buffer.from('\x89PNG\r\n\x1A\n', 'latin1');
const MB = 1024 * 1024;

describe('Assets (e2e)', () => {
  let app: INestApplication<Server>;
  let people: People;
  let storage: FakeStorage;

  beforeAll(async () => {
    const test = await createTestApp();
    ({ app, storage } = test);
    people = createPeople(test);
  });
  afterAll(() => app.close());

  const codeOf = (res: { status: number; body: unknown }) => [
    res.status,
    errorSchema.parse(res.body).code,
  ];
  const pathOf = (url: string) => url.replace(/^.*\/(upload|view)\//, '');

  const announce = (team: Team, file: Partial<CreateFile> = {}) =>
    team.owner.post(`${team.path}/files`, {
      name: 'post.png',
      mimeType: 'image/png',
      sizeBytes: PNG.length,
      ...file,
    });
  async function upload(
    team: Team,
    file: Partial<CreateFile> = {},
    data = PNG,
  ) {
    const res = await announce(team, file).expect(201);
    const { fileId, uploadUrl } = uploadSchema.parse(res.body);
    storage.files.set(pathOf(uploadUrl), data);
    return { fileId, path: pathOf(uploadUrl) };
  }
  async function readyFile(team: Team, file: Partial<CreateFile> = {}) {
    const { fileId } = await upload(team, file);
    await team.owner.post(`/files/${fileId}/complete`, {}).expect(200);
    return fileId;
  }
  async function newPiece(team: Team, kind = 'creative') {
    const project = projectSchema.parse(
      (await team.owner.post(`${team.path}/projects`, { name: 'P' })).body,
    );
    const pieces = [{ kind, title: 'Post' }];
    const res = await team.owner
      .post(`/projects/${project.id}/pieces`, { pieces })
      .expect(201);
    const { id } = pieceSchema.array().parse(res.body)[0];
    const read = async () =>
      pieceSchema.parse((await team.owner.get(`/pieces/${id}`)).body);
    return {
      id,
      projectId: project.id,
      read,
      move: async (status: string) => {
        const { revision } = await read();
        const to = { revision, status, afterId: null };
        return team.owner.post(`/pieces/${id}/move`, to).expect(200);
      },
      add: async (name = 'A', format?: string) => {
        const asset = { fileId: await readyFile(team), name, format };
        const added = await team.owner
          .post(`/pieces/${id}/assets`, asset)
          .expect(201);
        return assetSchema.parse(added.body);
      },
      assets: async () =>
        assetSchema
          .array()
          .parse((await team.owner.get(`/pieces/${id}/assets`)).body),
    };
  }

  describe('files', () => {
    it('are ready once uploaded, and open with a temporary link', async () => {
      const team = await people.newTeam();
      const viewer = await team.join('viewer');
      const { fileId, path } = await upload(team);
      await viewer.get(`/files/${fileId}/url`).expect(404);
      const size = { width: 1080, height: 1350 };
      const res = await team.owner
        .post(`/files/${fileId}/complete`, size)
        .expect(200);
      expect(res.body).toMatchObject({ id: fileId, name: 'post.png', ...size });
      const link = await viewer.get(`/files/${fileId}/url`).expect(200);
      const { url, expiresAt } = fileUrlSchema.parse(link.body);
      expect(pathOf(url)).toBe(path);
      const minutes = (Date.parse(expiresAt) - Date.now()) / 60_000;
      expect(Math.round(minutes)).toBe(60);
    });

    it.each([
      ['another type', { mimeType: 'image/jpeg' } as const, PNG],
      ['another size', { sizeBytes: 5 }, PNG],
      ['a page', {}, Buffer.from('<html>')],
    ])('reject %s than announced', async (_what, file, data) => {
      const team = await people.newTeam();
      const { fileId } = await upload(
        team,
        { sizeBytes: data.length, ...file },
        data,
      );
      const res = await team.owner.post(`/files/${fileId}/complete`, {});
      expect(codeOf(res)).toEqual([400, 'file.rejected']);
      await team.owner.get(`/files/${fileId}/url`).expect(404);
    });

    it('wait until they arrive', async () => {
      const team = await people.newTeam();
      const res = await announce(team);
      const { fileId } = uploadSchema.parse(res.body);
      const early = await team.owner.post(`/files/${fileId}/complete`, {});
      expect(codeOf(early)).toEqual([409, 'file.not_uploaded']);
      const piece = await newPiece(team);
      const asset = { fileId, name: 'A' };
      const used = await team.owner.post(`/pieces/${piece.id}/assets`, asset);
      expect(codeOf(used)).toEqual([409, 'file.not_ready']);
    });

    it('respect the size, type and room allowed', async () => {
      const team = await people.newTeam();
      const big = await announce(team, { sizeBytes: 50 * MB + 1 });
      expect(codeOf(big)).toEqual([413, 'file.too_large']);
      await team.owner
        .post(`${team.path}/files`, {
          name: 'x.exe',
          mimeType: 'application/x-msdownload',
          sizeBytes: 1,
        })
        .expect(400);
      const results = await Promise.all(
        Array.from({ length: 5 }, () => announce(team, { sizeBytes: 50 * MB })),
      );
      const statuses = results.map(({ status }) => status);
      expect(statuses.sort()).toEqual([201, 201, 201, 201, 413]);
      expect(codeOf(await announce(team))[1]).toBe('workspace.storage_full');
    });

    it('leave storage when nobody uses them', async () => {
      const team = await people.newTeam();
      const database = app.get(DatabaseService);
      const clean = () => cleanFiles(database, storage);
      const abandoned = await upload(team);
      await people.service((tx) =>
        sql`update app.files set created_at = now() - interval '2 days'
          where id = ${abandoned.fileId}`.execute(tx),
      );
      const recent = await upload(team);
      const piece = await newPiece(team);
      const [one, two] = [await piece.add('1'), await piece.add('2')];
      const paths = [one, two].map(
        ({ versions }) => `${team.id}/${versions[0].file.id}`,
      );

      await team.owner.delete(`/assets/${one.id}`).expect(204);
      await clean();
      expect(storage.files.has(abandoned.path)).toBe(false);
      expect(storage.files.has(recent.path)).toBe(true);
      expect(paths.map((p) => storage.files.has(p))).toEqual([false, true]);

      await team.owner.delete(`/projects/${piece.projectId}`).expect(204);
      await people.service((tx) =>
        sql`update app.projects set deleted_at = now() - interval '31 days'
          where id = ${piece.projectId}`.execute(tx),
      );
      await purgeDeleted(database);
      await clean();
      expect(storage.files.has(paths[1])).toBe(false);
    });
  });

  it('uses an own photo as cover', async () => {
    const team = await people.newTeam();
    const fileId = await readyFile(team);
    const project = { name: 'P', cover: { fileId } };
    const res = await team.owner
      .post(`${team.path}/projects`, project)
      .expect(201);
    const { id, cover } = projectSchema.parse(res.body);
    expect(cover).toEqual({ fileId });
    const drawn = { key: 'cup', background: 'oat' };
    const changed = await team.owner.patch(`/projects/${id}`, { cover: drawn });
    expect(projectSchema.parse(changed.body).cover).toEqual(drawn);
    const other = await people.newTeam();
    const foreign = { name: 'P', cover: { fileId: await readyFile(other) } };
    await team.owner.post(`${team.path}/projects`, foreign).expect(404);
  });

  describe('versions', () => {
    it('start the approval again, only for what changed', async () => {
      const team = await people.newTeam();
      const piece = await newPiece(team);
      const [a] = [await piece.add('A'), await piece.add('B')];
      await piece.move('in_review');
      await piece.move('approved');
      const res = await team.owner
        .post(`/assets/${a.id}/versions`, { fileId: await readyFile(team) })
        .expect(201);
      const asset = assetSchema.parse(res.body);
      expect(asset.versions.map(({ number }) => number)).toEqual([2, 1]);
      expect((await piece.read()).status).toBe('draft');
      const statuses = (await piece.assets()).map((x) => [x.name, x.status]);
      expect(statuses).toEqual([
        ['A', 'pending'],
        ['B', 'approved'],
      ]);
      // The one that was approved does not need another signature.
      await piece.move('in_review');
      await piece.move('approved');
      const reviews = await people.service((tx) =>
        tx
          .selectFrom('app.reviews')
          .where('piece_id', '=', piece.id)
          .select('superseded_at')
          .execute(),
      );
      const live = reviews.filter((review) => !review.superseded_at);
      expect([reviews.length, live.length]).toEqual([3, 2]);
    });

    it('cannot be added to what was delivered', async () => {
      const team = await people.newTeam();
      const piece = await newPiece(team, 'files');
      const asset = await piece.add();
      await piece.move('in_review');
      await piece.move('approved');
      await piece.move('delivered');
      const fileId = await readyFile(team);
      for (const res of [
        await team.owner.post(`/assets/${asset.id}/versions`, { fileId }),
        await team.owner.delete(`/assets/${asset.id}`),
      ]) {
        expect(codeOf(res)).toEqual([409, 'piece.delivered']);
      }
    });
  });

  it('closes a review when the last pending variation is removed', async () => {
    const team = await people.newTeam();
    const piece = await newPiece(team);
    const only = await piece.add('A');
    await piece.move('in_review');
    await team.owner.delete(`/assets/${only.id}`).expect(204);
    expect((await piece.read()).status).toBe('draft');
  });

  it('does not add files to a text', async () => {
    const team = await people.newTeam();
    const piece = await newPiece(team, 'copy');
    const asset = { fileId: await readyFile(team), name: 'A' };
    const res = await team.owner.post(`/pieces/${piece.id}/assets`, asset);
    expect(codeOf(res)).toEqual([409, 'piece.no_files']);
  });

  it('lists the creatives by pages and by format', async () => {
    const team = await people.newTeam();
    const piece = await newPiece(team);
    for (const name of ['1', '2', '3']) await piece.add(name, 'feed');
    await piece.add('4', 'story');
    await (await newPiece(team, 'files')).add('no');
    const page = async (query: string) =>
      creativesPageSchema.parse(
        (await team.owner.get(`${team.path}/assets?${query}`).expect(200)).body,
      );
    const names = ({ items }: Awaited<ReturnType<typeof page>>) =>
      items.map(({ asset }) => asset.name);
    const first = await page('limit=3');
    expect(names(first)).toEqual(['4', '3', '2']);
    const second = await page(`limit=3&cursor=${first.nextCursor}`);
    expect([names(second), second.nextCursor]).toEqual([['1'], null]);
    expect(names(await page('format=story'))).toEqual(['4']);
    await team.owner.get(`${team.path}/assets?cursor=x`).expect(400);
    await team.owner.get(`${team.path}/assets?limit=101`).expect(400);
  });

  it('is read only for viewers and closed for strangers', async () => {
    const team = await people.newTeam();
    const viewer = await team.join('viewer');
    const stranger = await people.newPerson();
    const piece = await newPiece(team);
    const asset = await piece.add();
    const fileId = await readyFile(team);
    const file = { name: 'x', mimeType: 'image/png', sizeBytes: 1 };
    const statuses = async (person: Person) => [
      (await person.get(`${team.path}/assets`)).status,
      (await person.get(`/pieces/${piece.id}/assets`)).status,
      (await person.get(`/files/${fileId}/url`)).status,
      (await person.post(`${team.path}/files`, file)).status,
      (await person.post(`/files/${fileId}/complete`, {})).status,
      (await person.post(`/pieces/${piece.id}/assets`, { fileId, name: 'x' }))
        .status,
      (await person.post(`/assets/${asset.id}/versions`, { fileId })).status,
      (await person.delete(`/assets/${asset.id}`)).status,
    ];
    expect(await statuses(viewer)).toEqual([
      200, 200, 200, 403, 403, 403, 403, 403,
    ]);
    expect(await statuses(stranger)).toEqual(Array(8).fill(404));
  });
});
