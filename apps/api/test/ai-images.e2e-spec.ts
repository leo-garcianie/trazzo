import { Logger } from '@nestjs/common';
import {
  imageRequestSchema,
  usageSchema,
  type CreateImages,
} from '@trazzo/contracts';
import { sql } from 'kysely';
import { ImageRefused } from './../src/ai/image-model.js';
import { ImageRunner } from './../src/ai/image-runner.js';
import { DatabaseService } from './../src/database/database.service.js';
import { createTestApp } from './app.js';
import { createPeople, type People, type Team } from './people.js';
import { createPieces, type Pieces } from './pieces.js';

describe('Trazzo IA: images (e2e)', () => {
  let test: Awaited<ReturnType<typeof createTestApp>>;
  let people: People;
  let pieces: Pieces;
  let runner: ImageRunner;
  let team: Team;
  let piece: Awaited<ReturnType<Pieces['newPiece']>>;

  beforeAll(async () => {
    test = await createTestApp();
    people = createPeople(test);
    pieces = createPieces(test.storage);
    const { app, storage, imageModel } = test;
    runner = new ImageRunner(app.get(DatabaseService), storage, imageModel);
  });
  beforeEach(async () => {
    test.imageModel.ready = true;
    test.storage.ready = true;
    test.imageModel.prompts.length = 0;
    test.imageModel.failures.length = 0;
    await people.service((tx) => tx.deleteFrom('app.ai_daily_spend').execute());
    team = await people.newTeam();
    piece = await pieces.newPiece(team);
  });
  afterEach(() => vi.restoreAllMocks());
  afterAll(() => test.app.close());

  const quiet = () =>
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  const ask = (images: Partial<CreateImages> = {}) =>
    team.owner.post(`/projects/${piece.projectId}/images`, {
      prompt: 'Una bolsa sobre piedra clara',
      format: 'feed',
      count: 2,
      ...images,
    });
  const order = async (images: Partial<CreateImages> = {}) =>
    imageRequestSchema.parse((await ask(images).expect(202)).body);
  const read = async (id: string) =>
    imageRequestSchema.parse(
      (await team.owner.get(`/ai-requests/${id}`).expect(200)).body,
    );
  const creditsLeft = async () =>
    usageSchema.parse((await team.owner.get(`${team.path}/usage`)).body).credits
      .left;
  const age = (
    id: string,
    minutes: number,
    column: 'created_at' | 'started_at',
  ) =>
    people.service((tx) =>
      tx
        .updateTable('app.ai_requests')
        .set({ [column]: sql<Date>`now() - ${minutes} * interval '1 minute'` })
        .where('id', '=', id)
        .execute(),
    );

  it('generates them, and one goes into a piece', async () => {
    const { id, status, files } = await order();
    expect({ status, files }).toEqual({ status: 'queued', files: [] });
    expect(await creditsLeft()).toBe(76);

    expect(await runner.runNext()).toBe(true);
    expect(await runner.runNext()).toBe(false);
    const done = await read(id);
    expect(done).toMatchObject({ status: 'done', error: null });
    expect(done.files).toHaveLength(2);
    expect(done.files[0]).toMatchObject({ width: 1024, height: 1024 });
    expect(await creditsLeft()).toBe(76);

    const asset = { fileId: done.files[0].id, name: 'A', format: 'Feed' };
    await team.owner.post(`${piece.path}/assets`, asset).expect(201);
  });

  it('follows the kit of the project, another one or none', async () => {
    const newKit = async (name: string, hex: string) => {
      const kit = { name, colors: [{ name, hex }], voice: `Voz ${name}` };
      const res = await team.owner.post(`${team.path}/brand-kits`, kit);
      return (res.body as { id: string }).id;
    };
    const brandKitId = await newKit('Tinta', '#111111');
    const other = await newKit('Rosa', '#FF00AA');
    await team.owner
      .patch(`/projects/${piece.projectId}`, { brandKitId })
      .expect(200);
    await order({ count: 1 });
    await order({ count: 1, brandKitId: other });
    await order({ count: 1, brandKitId: null });
    while (await runner.runNext());
    const [first, second, third] = test.imageModel.prompts;
    expect(first).toContain('Tinta #111111');
    expect(first).toContain('Voz Tinta');
    expect(second).toContain('Rosa #FF00AA');
    expect(third).not.toContain('#');

    const stranger = await people.newTeam();
    const theirs = await stranger.owner.post(`${stranger.path}/brand-kits`, {
      name: 'X',
    });
    await ask({ brandKitId: (theirs.body as { id: string }).id }).expect(404);
  });

  it('gives back the credits of the ones that fail', async () => {
    quiet();
    const partial = await order({ count: 4 });
    test.imageModel.failures.push(new Error('Down'), new ImageRefused());
    await runner.runNext();
    expect(await read(partial.id)).toMatchObject({
      status: 'partial',
      error: 'ai.failed',
      files: [{}, {}],
    });
    expect(await creditsLeft()).toBe(76);

    const refused = await order({ count: 1 });
    test.imageModel.failures.push(new ImageRefused());
    await runner.runNext();
    expect(await read(refused.id)).toMatchObject({
      status: 'failed',
      error: 'ai.refused',
    });
    expect(await creditsLeft()).toBe(76);
  });

  it('only generates what is missing after a crash', async () => {
    const { id } = await order({ count: 2 });
    quiet();
    // It dies when it was about to write down the result.
    const crash = vi
      .spyOn(runner as unknown as { finish: () => Promise<void> }, 'finish')
      .mockRejectedValueOnce(new Error('Killed'));
    test.imageModel.failures.push(new Error('Down'));
    await expect(runner.runNext()).rejects.toThrow('Killed');
    crash.mockRestore();
    expect((await read(id)).status).toBe('running');
    expect(await runner.runNext()).toBe(false);

    await age(id, 16, 'started_at');
    expect(await runner.runNext()).toBe(true);
    expect(test.imageModel.prompts).toHaveLength(3);
    const done = await read(id);
    expect(done.status).toBe('done');
    expect(done.files).toHaveLength(2);
    expect(await creditsLeft()).toBe(76);
  });

  it('gives up after an hour', async () => {
    const { id } = await order({ count: 1 });
    await age(id, 61, 'created_at');
    await runner.runNext();
    expect((await read(id)).status).toBe('failed');
    expect(test.imageModel.prompts).toHaveLength(0);
    expect(await creditsLeft()).toBe(100);
  });

  it('does not charge twice for the same request', async () => {
    const send = () => ask({ count: 1 }).set('Idempotency-Key', 'same');
    const first = imageRequestSchema.parse((await send().expect(202)).body);
    const again = imageRequestSchema.parse((await send().expect(202)).body);
    expect(again.id).toBe(first.id);
    expect(await creditsLeft()).toBe(88);
    await runner.runNext();
  });

  it('says what is missing before charging', async () => {
    const poor = await ask({ count: 8 }).expect(202);
    expect(poor.body).toMatchObject({ status: 'queued' });
    const res = await ask({ count: 1 }).expect(402);
    expect(res.body).toMatchObject({
      code: 'credits.not_enough',
      details: { needed: 12, left: 4 },
    });
    quiet();
    test.storage.ready = false;
    const files = await ask().expect(503);
    expect(files.body).toMatchObject({ code: 'files.unavailable' });
    test.imageModel.ready = false;
    const model = await ask().expect(503);
    expect(model.body).toMatchObject({ code: 'ai.unavailable' });
    await runner.runNext();
  });

  it('belongs to who asked, and viewers cannot ask', async () => {
    const { id } = await order({ count: 1 });
    const editor = await team.join('editor');
    const viewer = await team.join('viewer');
    await editor.get(`/ai-requests/${id}`).expect(404);
    const body = { prompt: 'A', format: 'feed', count: 1 };
    await viewer.post(`/projects/${piece.projectId}/images`, body).expect(403);
    await ask({ count: 3 as 1 }).expect(400);
    await runner.runNext();
  });
});
