import {
  brandKitSchema,
  creditEntriesPageSchema,
  projectSchema,
  usageSchema,
} from '@trazzo/contracts';
import { sql } from 'kysely';
import { DatabaseService } from './../src/database/database.service.js';
import { renewFreeCredits } from './../src/billing/renew-credits.js';
import { createTestApp } from './app.js';
import { createPeople, type People, type Team } from './people.js';
import { createPieces, type Pieces } from './pieces.js';

describe('Brand kits and credits (e2e)', () => {
  let test: Awaited<ReturnType<typeof createTestApp>>;
  let people: People;
  let pieces: Pieces;
  let team: Team;

  beforeAll(async () => {
    test = await createTestApp();
    people = createPeople(test);
    pieces = createPieces(test.storage);
    team = await people.newTeam();
  });
  afterAll(() => test.app.close());

  const newKit = async (kit: object = {}, own = team) => {
    const body = { name: `Kit ${Math.random()}`, ...kit };
    const res = await own.owner.post(`${own.path}/brand-kits`, body);
    expect(res.status).toBe(201);
    return brandKitSchema.parse(res.body);
  };

  it('keeps the logo, the colors and the voice of each client', async () => {
    const logoFileId = await pieces.readyFile(team);
    const colors = [{ name: 'Tinta', hex: '#1F2A44' }];
    const kit = await newKit({ logoFileId, colors, voice: 'Cercana.' });
    expect(kit).toMatchObject({
      logo: { id: logoFileId },
      colors,
      voice: 'Cercana.',
    });
    const viewer = await team.join('viewer');
    const list = await viewer.get(`${team.path}/brand-kits`).expect(200);
    expect(brandKitSchema.array().parse(list.body)).toContainEqual(kit);
    await viewer.patch(`/brand-kits/${kit.id}`, { voice: '' }).expect(403);
  });

  it('does not repeat names or take colors that are not colors', async () => {
    const { name, id } = await newKit();
    const other = await newKit();
    const path = `${team.path}/brand-kits`;
    const again = await team.owner.post(path, { name }).expect(409);
    expect(again.body).toMatchObject({ code: 'brand_kit.name_taken' });
    await team.owner.patch(`/brand-kits/${other.id}`, { name }).expect(409);
    await team.owner.patch(`/brand-kits/${id}`, { name }).expect(200);
    const colors = [{ name: 'Rojo', hex: 'red' }];
    await team.owner.post(path, { name: 'X', colors }).expect(400);
  });

  it('throws away the logo it replaces, and the last one with the kit', async () => {
    const [first, second] = [
      await pieces.readyFile(team),
      await pieces.readyFile(team),
    ];
    const kit = await newKit({ logoFileId: first });
    const path = `/brand-kits/${kit.id}`;
    await team.owner.patch(path, { logoFileId: second }).expect(200);
    await team.owner.get(`/files/${first}/url`).expect(404);
    await team.owner.get(`/files/${second}/url`).expect(200);
    await team.owner.delete(path).expect(204);
    await team.owner.get(`/files/${second}/url`).expect(404);
  });

  it('only takes images of the workspace as a logo', async () => {
    const { projectId } = await pieces.newPiece(team);
    const path = `${team.path}/brand-kits`;
    const logoFileId = await pieces.readyFile(team, { projectId });
    await team.owner.post(path, { name: 'L', logoFileId }).expect(400);
    const stranger = await people.newTeam();
    const theirs = await pieces.readyFile(stranger);
    await team.owner.post(path, { name: 'L', logoFileId: theirs }).expect(404);
  });

  it('gives a project the kit of its own workspace', async () => {
    const kit = await newKit();
    const body = { name: 'P', brandKitId: kit.id };
    const res = await team.owner.post(`${team.path}/projects`, body);
    const project = projectSchema.parse(res.body);
    expect(project.brandKitId).toBe(kit.id);

    const stranger = await people.newTeam();
    const theirs = await newKit({}, stranger);
    const path = `/projects/${project.id}`;
    await team.owner.patch(path, { brandKitId: theirs.id }).expect(404);
    await stranger.owner.get(`/brand-kits/${kit.id}`).expect(404);
    await stranger.owner
      .patch(`/brand-kits/${kit.id}`, { voice: 'x' })
      .expect(404);

    await team.owner.delete(`/brand-kits/${kit.id}`).expect(204);
    const after = projectSchema.parse((await team.owner.get(path)).body);
    expect(after.brandKitId).toBeNull();
  });

  describe('usage', () => {
    const usageOf = async (own: Team) =>
      usageSchema.parse((await own.owner.get(`${own.path}/usage`)).body);
    const entriesOf = async (own: Team) =>
      creditEntriesPageSchema.parse(
        (await own.owner.get(`${own.path}/usage/entries`)).body,
      ).items;

    it('starts with the credits of the plan', async () => {
      const own = await people.newTeam();
      await pieces.newPiece(own);
      expect(await usageOf(own)).toMatchObject({
        plan: 'team',
        people: { used: 1, limit: 10 },
        activeProjects: { used: 1, limit: null },
        credits: { left: 100, granted: 100 },
      });
      const [entry, ...others] = await entriesOf(own);
      expect(entry).toMatchObject({
        kind: 'grant',
        amount: 100,
        request: null,
      });
      expect(others).toEqual([]);
    });

    it('shows totals to editors, the detail only to owners', async () => {
      const editor = await team.join('editor');
      const viewer = await team.join('viewer');
      await editor.get(`${team.path}/usage`).expect(200);
      await editor.get(`${team.path}/usage/entries`).expect(403);
      await viewer.get(`${team.path}/usage`).expect(403);
      const stranger = await people.newPerson();
      await stranger.get(`${team.path}/usage`).expect(404);
    });

    it('renews free workspaces once a month, without adding up', async () => {
      const own = await people.newTeam();
      const setPeriod = (plan: 'free' | 'team') =>
        people.service((tx) =>
          tx
            .updateTable('app.subscriptions')
            .set({
              plan,
              current_period_start: sql<string>`current_date - 75`,
              current_period_end: sql<string>`current_date - 45`,
            })
            .where('workspace_id', '=', own.id)
            .execute(),
        );
      const database = test.app.get(DatabaseService);

      await setPeriod('team');
      await renewFreeCredits(database);
      expect((await usageOf(own)).credits.left).toBe(0);

      await setPeriod('free');
      await renewFreeCredits(database);
      await renewFreeCredits(database);
      const { credits } = await usageOf(own);
      expect(credits).toMatchObject({ left: 100, granted: 100 });
      expect(Date.parse(credits.renewsOn)).toBeGreaterThan(Date.now());
      expect(await entriesOf(own)).toHaveLength(1);
    });
  });
});
