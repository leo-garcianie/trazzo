import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import {
  briefSchema,
  documentSchema,
  documentVersionSchema,
  errorSchema,
  pieceSchema,
  projectSchema,
  type DocumentContent,
} from '@trazzo/contracts';
import { sql } from 'kysely';
import { createTestApp } from './app.js';
import { createPeople, type People, type Person, type Team } from './people.js';

const text = (...lines: string[]): DocumentContent => ({
  type: 'doc',
  content: lines.map((line) => ({
    type: 'paragraph',
    content: [{ type: 'text', text: line }],
  })),
});

describe('Documents (e2e)', () => {
  let app: INestApplication<Server>;
  let people: People;

  beforeAll(async () => {
    const test = await createTestApp();
    app = test.app;
    people = createPeople(test);
  });
  afterAll(() => app.close());

  const codeOf = (res: { status: number; body: unknown }) => [
    res.status,
    errorSchema.parse(res.body).code,
  ];

  async function newBrief(team: Team) {
    const project = projectSchema.parse(
      (await team.owner.post(`${team.path}/projects`, { name: 'P' })).body,
    );
    const pieces = [{ kind: 'brief', title: 'Brief' }];
    const res = await team.owner
      .post(`/projects/${project.id}/pieces`, { pieces })
      .expect(201);
    const { id } = pieceSchema.array().parse(res.body)[0];
    const path = `/pieces/${id}/document`;
    return {
      id,
      path,
      projectId: project.id,
      read: async (person: Person) =>
        documentSchema.parse((await person.get(path).expect(200)).body),
      save: (person: Person, revision: number, ...lines: string[]) =>
        person.put(path, { revision, content: text(...lines) }),
      versions: async () =>
        documentVersionSchema
          .array()
          .parse((await team.owner.get(`${path}/versions`)).body),
      piece: async () =>
        pieceSchema.parse((await team.owner.get(`/pieces/${id}`)).body),
    };
  }
  /** As if a minute had passed without saving. */
  const expireTurn = (pieceId: string) =>
    people.service((tx) =>
      tx
        .updateTable('app.documents')
        .set({ editing_until: sql<Date>`now() - interval '1 second'` })
        .where('piece_id', '=', pieceId)
        .execute(),
    );

  it('saves the text and who wrote it', async () => {
    const team = await people.newTeam();
    const brief = await newBrief(team);
    expect(await brief.read(team.owner)).toMatchObject({
      content: { type: 'doc', content: [] },
      revision: 1,
      editing: null,
    });
    await brief.save(team.owner, 1, 'Hola', 'mundo').expect(200);
    const saved = await brief.read(team.owner);
    expect(saved).toMatchObject({
      content: text('Hola', 'mundo'),
      revision: 2,
      updatedBy: { id: team.owner.id },
      editing: { id: team.owner.id },
    });
  });

  it('lets one person write at a time', async () => {
    const team = await people.newTeam();
    const editor = await team.join('editor');
    const brief = await newBrief(team);
    const [first, second] = [team.owner, editor];
    await first.post(`${brief.path}/lock`).expect(200);

    for (const res of [
      await second.post(`${brief.path}/lock`),
      await brief.save(second, 1, 'X'),
    ]) {
      expect(codeOf(res)).toEqual([409, 'document.locked']);
      expect(errorSchema.parse(res.body).details).toEqual({
        editing: { id: first.id, fullName: first.id },
      });
    }
    // Only who has the turn can give it back.
    await second.delete(`${brief.path}/lock`).expect(204);
    expect((await brief.read(second)).editing?.id).toBe(first.id);
    await first.delete(`${brief.path}/lock`).expect(204);
    await second.post(`${brief.path}/lock`).expect(200);
  });

  it('gives the turn away after a minute, without losing anything', async () => {
    const team = await people.newTeam();
    const editor = await team.join('editor');
    const brief = await newBrief(team);
    await brief.save(team.owner, 1, 'De la dueña').expect(200);
    await expireTurn(brief.id);
    expect((await brief.read(editor)).editing).toBeNull();
    await editor.post(`${brief.path}/lock`).expect(200);
    await brief.save(editor, 2, 'Del editor').expect(200);
    await editor.delete(`${brief.path}/lock`).expect(204);

    const late = await brief.save(team.owner, 2, 'Tarde');
    expect(codeOf(late)).toEqual([409, 'document.revision_conflict']);
    const versions = await brief.versions();
    expect(versions.map((v) => [v.number, v.createdBy.id])).toEqual([
      [2, editor.id],
      [1, team.owner.id],
    ]);
  });

  it('does not fill the history while someone keeps their turn', async () => {
    const team = await people.newTeam();
    const brief = await newBrief(team);
    await team.owner.post(`${brief.path}/lock`).expect(200);
    for (const [index, line] of ['A', 'A B'].entries()) {
      await brief.save(team.owner, index + 1, line).expect(200);
      await team.owner.post(`${brief.path}/lock`).expect(200);
    }
    expect(await brief.versions()).toHaveLength(0);
    await team.owner.delete(`${brief.path}/lock`).expect(204);
    expect(await brief.versions()).toHaveLength(1);
  });

  it('recovers a version without deleting the others', async () => {
    const team = await people.newTeam();
    const brief = await newBrief(team);
    await brief.save(team.owner, 1, 'Uno').expect(200);
    await team.owner.delete(`${brief.path}/lock`).expect(204);
    // Nothing changed, so there is nothing new to keep.
    await team.owner.post(`${brief.path}/lock`).expect(200);
    await team.owner.delete(`${brief.path}/lock`).expect(204);
    const [first] = await brief.versions();
    await brief.save(team.owner, 2, 'Dos').expect(200);

    const old = await team.owner.get(`/document-versions/${first.id}`);
    expect(old.body).toMatchObject({ content: text('Uno') });
    await team.owner.post(`/document-versions/${first.id}/restore`).expect(200);
    expect(await brief.read(team.owner)).toMatchObject({
      content: text('Uno'),
      editing: null,
    });
    const versions = await brief.versions();
    expect(versions.map((v) => [v.number, v.restoredFrom])).toEqual([
      [3, 1],
      [2, null],
      [1, null],
    ]);
  });

  it('loses the approval when the text changes', async () => {
    const team = await people.newTeam();
    const brief = await newBrief(team);
    await brief.save(team.owner, 1, 'Listo').expect(200);
    const move = async (status: string) => {
      const { revision } = await brief.piece();
      const to = { revision, status, afterId: null };
      await team.owner.post(`/pieces/${brief.id}/move`, to).expect(200);
    };
    await move('in_review');
    await brief.save(team.owner, 2, 'Listo ya').expect(200);
    expect((await brief.piece()).status).toBe('in_review');
    await move('approved');
    // The approval is for the text as it was at that moment.
    const { approved } = await people.service((tx) =>
      tx
        .selectFrom('app.reviews as r')
        .innerJoin(
          'app.document_versions as v',
          'v.id',
          'r.document_version_id',
        )
        .where('r.piece_id', '=', brief.id)
        .select('v.content as approved')
        .executeTakeFirstOrThrow(),
    );
    expect(approved).toEqual(text('Listo ya'));

    await brief.save(team.owner, 3, 'Otra cosa').expect(200);
    expect((await brief.piece()).status).toBe('draft');
    await move('in_review');
    await move('approved');
    await move('delivered');
    const res = await brief.save(team.owner, 4, 'X');
    expect(codeOf(res)).toEqual([409, 'piece.delivered']);
  });

  it('lists the briefs of the workspace', async () => {
    const team = await people.newTeam();
    const viewer = await team.join('viewer');
    const brief = await newBrief(team);
    await brief.save(team.owner, 1, 'Hola').expect(200);
    const list = async (person: Person) =>
      briefSchema
        .array()
        .parse((await person.get(`${team.path}/briefs`).expect(200)).body);
    expect(await list(team.owner)).toMatchObject([
      { piece: { id: brief.id, cost: null }, excerpt: 'Hola' },
    ]);
    expect((await list(viewer))[0].piece).not.toHaveProperty('cost');
    await team.owner.post(`/projects/${brief.projectId}/archive`).expect(200);
    expect(await list(team.owner)).toEqual([]);
  });

  it.each([
    { type: 'doc', content: [{ type: 'script' }] },
    {
      type: 'doc',
      content: [
        {
          type: 'text',
          text: 'x',
          marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }],
        },
      ],
    },
    { type: 'paragraph' },
  ])('rejects content the editor cannot make: %j', async (content) => {
    const team = await people.newTeam();
    const brief = await newBrief(team);
    await team.owner.put(brief.path, { revision: 1, content }).expect(400);
  });

  it('accepts a long brief, but not any size', async () => {
    const team = await people.newTeam();
    const brief = await newBrief(team);
    await brief.save(team.owner, 1, 'x'.repeat(500_000)).expect(200);
    const res = await brief.save(team.owner, 2, 'x'.repeat(1_100_000));
    expect(res.status).toBe(413);
  });

  it('is read only for viewers and closed for strangers', async () => {
    const team = await people.newTeam();
    const viewer = await team.join('viewer');
    const stranger = await people.newPerson();
    const brief = await newBrief(team);
    await brief.save(team.owner, 1, 'Uno').expect(200);
    await team.owner.delete(`${brief.path}/lock`).expect(204);
    const [version] = await brief.versions();
    const versionPath = `/document-versions/${version.id}`;
    const statuses = async (person: Person) => [
      (await person.get(brief.path)).status,
      (await person.get(`${brief.path}/versions`)).status,
      (await person.get(versionPath)).status,
      (await brief.save(person, 2, 'X')).status,
      (await person.post(`${brief.path}/lock`)).status,
      (await person.delete(`${brief.path}/lock`)).status,
      (await person.post(`${versionPath}/restore`)).status,
    ];
    expect(await statuses(viewer)).toEqual([200, 200, 200, 403, 403, 403, 403]);
    expect(await statuses(stranger)).toEqual(Array(7).fill(404));
  });

  describe('live updates', () => {
    const messages = (topic: string) =>
      people.service(async (tx) => {
        await sql`reset role`.execute(tx);
        const { rows } = await sql<{ event: string; payload: object }>`
          select event, payload from realtime.messages
          where topic = ${topic} and private`.execute(tx);
        return rows;
      });
    const canListen = (person: Person, topic: string) =>
      people.service(async (tx) => {
        await sql`reset role`.execute(tx);
        await sql`select realtime.send('{}', 'x', ${topic}, true)`.execute(tx);
        await sql`select set_config('test.uid', ${person.id}, true),
          set_config('realtime.topic', ${topic}, true)`.execute(tx);
        await sql`set local role authenticated`.execute(tx);
        const { rows } = await sql`select 1 from realtime.messages`.execute(tx);
        return rows.length > 0;
      });

    it('tell what changed, never the content', async () => {
      const team = await people.newTeam();
      const brief = await newBrief(team);
      await brief.save(team.owner, 1, 'Secreto').expect(200);
      expect(await messages(`project:${brief.projectId}`)).toEqual([
        { event: 'piece.changed', payload: { id: brief.id, revision: 1 } },
        { event: 'document.changed', payload: { id: brief.id, revision: 2 } },
      ]);
    });

    it('reach only the members and the person they are for', async () => {
      const team = await people.newTeam();
      const viewer = await team.join('viewer');
      const stranger = await people.newPerson();
      const { projectId } = await newBrief(team);
      const project = `project:${projectId}`;
      expect(await canListen(viewer, project)).toBe(true);
      expect(await canListen(stranger, project)).toBe(false);
      expect(await canListen(viewer, `profile:${viewer.id}`)).toBe(true);
      expect(await canListen(stranger, `profile:${viewer.id}`)).toBe(false);
      expect(await canListen(viewer, 'project:')).toBe(false);
      expect(await canListen(viewer, 'other')).toBe(false);
      await team.owner.delete(`${team.path}/members/${viewer.id}`).expect(204);
      expect(await canListen(viewer, project)).toBe(false);
    });
  });
});
