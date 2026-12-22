import { Logger } from '@nestjs/common';
import {
  activityPageSchema,
  aiMessagesPageSchema,
  chatEventSchema,
  conversationSchema,
  creditEntriesPageSchema,
  pieceSchema,
  usageSchema,
} from '@trazzo/contracts';
import { sql } from 'kysely';
import { recoverAnswers } from './../src/ai/recover.js';
import { DatabaseService } from './../src/database/database.service.js';
import { createTestApp } from './app.js';
import { createPeople, type People, type Person, type Team } from './people.js';
import { createPieces, type Pieces } from './pieces.js';

describe('Trazzo IA: chat and rewriting (e2e)', () => {
  let test: Awaited<ReturnType<typeof createTestApp>>;
  let people: People;
  let pieces: Pieces;
  let team: Team;
  let brief: Awaited<ReturnType<Pieces['newPiece']>>;

  beforeAll(async () => {
    test = await createTestApp();
    people = createPeople(test);
    pieces = createPieces(test.storage);
  });
  beforeEach(async () => {
    await forgetSpending();
    test.textModel.ready = true;
    test.textModel.waits = false;
    test.textModel.chats.length = 0;
    test.textModel.says('Hola');
    team = await people.newTeam();
    brief = await pieces.newPiece(team, 'brief', { piece: { costMinor: 777 } });
    await brief.write(1, 'Lanzar en marzo');
  });
  afterEach(() => vi.restoreAllMocks());
  afterAll(() => test.app.close());

  const quiet = () =>
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  const spent = () =>
    people.service(async (tx) => {
      const rows = await tx
        .selectFrom('app.ai_daily_spend')
        .select('spent_usd')
        .execute();
      return rows.reduce((sum, row) => sum + Number(row.spent_usd), 0);
    });
  const forgetSpending = () =>
    people.service((tx) => tx.deleteFrom('app.ai_daily_spend').execute());
  const creditsLeft = async () =>
    usageSchema.parse((await team.owner.get(`${team.path}/usage`)).body).credits
      .left;

  async function newChat(person: Person = team.owner) {
    const res = await person
      .post(`/projects/${brief.projectId}/conversations`)
      .expect(201);
    const { id } = conversationSchema.parse(res.body);
    const path = `/conversations/${id}/messages`;
    const send = async (body: object) => {
      const res = await person.post(path, body).expect(200);
      expect(res.headers['content-type']).toBe('text/event-stream');
      const events = res.text
        .split('\n\n')
        .filter((line) => line.startsWith('data: '))
        .map((line) => chatEventSchema.parse(JSON.parse(line.slice(6))));
      const end = events.at(-1)!;
      if (end.type !== 'end') throw new Error('It did not finish');
      return { events, ...end };
    };
    const read = async () =>
      aiMessagesPageSchema.parse((await person.get(path)).body).items;
    return { id, path, send, read };
  }

  it('answers little by little and says what it read', async () => {
    const chat = await newChat();
    const { events, answer, credits, error } = await chat.send({
      text: '¿Cuándo sale?',
    });
    expect(events.map(({ type }) => type)).toEqual(['start', 'text', 'end']);
    expect(error).toBeNull();
    expect(answer).toMatchObject({
      content: 'Hola',
      status: 'complete',
      sources: [{ pieceId: brief.id, title: 'Post' }],
    });
    // One cent is four credits; the other six come back.
    expect(credits).toEqual({ used: 4, left: 96 });
    expect((await chat.read()).map(({ content }) => content)).toEqual([
      'Hola',
      '¿Cuándo sale?',
    ]);
    const list = await team.owner.get(
      `/projects/${brief.projectId}/conversations`,
    );
    expect(conversationSchema.array().parse(list.body)[0].title).toBe(
      '¿Cuándo sale?',
    );
  });

  it('reads the project, without amounts, and remembers the conversation', async () => {
    const chat = await newChat();
    await chat.send({ text: 'Uno' });
    await chat.send({ text: 'Dos', locale: 'en' });
    const [first, second] = test.textModel.chats;
    expect(first.context).toContain('Lanzar en marzo');
    expect(first.context).not.toContain('777');
    expect(first.locale).toBe('es');
    expect(second.locale).toBe('en');
    expect(second.turns).toEqual([
      { role: 'user', text: 'Uno' },
      { role: 'assistant', text: 'Hola' },
      { role: 'user', text: 'Dos' },
    ]);
  });

  it('keeps what it wrote when it is stopped, and goes on from there', async () => {
    test.textModel.says('Primera parte');
    test.textModel.waits = true;
    const chat = await newChat();
    const sent = chat.send({ text: 'Escribe' });
    const answer = await vi.waitFor(async () => {
      const [last] = await chat.read();
      expect(last.role).toBe('assistant');
      return last;
    });
    const busy = await team.owner.post(chat.path, { text: '¿Y?' }).expect(409);
    expect(busy.body).toMatchObject({ code: 'ai.busy' });
    // Nobody else can stop it.
    const editor = await team.join('editor');
    await editor.post(`/messages/${answer.id}/stop`).expect(404);

    await team.owner.post(`/messages/${answer.id}/stop`).expect(204);
    expect((await sent).answer).toMatchObject({
      content: 'Primera parte',
      status: 'stopped',
    });

    test.textModel.waits = false;
    test.textModel.says(' y segunda');
    const { events, answer: whole } = await chat.send({ resume: true });
    expect(events[0]).toMatchObject({ question: null });
    expect(whole).toMatchObject({
      id: answer.id,
      content: 'Primera parte y segunda',
      status: 'complete',
    });
    const again = await team.owner
      .post(chat.path, { resume: true })
      .expect(409);
    expect(again.body).toMatchObject({ code: 'ai.nothing_to_resume' });
  });

  it('charges nothing for what fails or is refused', async () => {
    quiet();
    const chat = await newChat();
    const before = await spent();
    test.textModel.says('A medias', { reason: 'failed', costUsd: 0.02 });
    const failed = await chat.send({ text: 'Uno' });
    expect(failed).toMatchObject({
      error: 'ai.failed',
      answer: { status: 'failed', content: 'A medias' },
      credits: { used: 0, left: 100 },
    });
    // We did pay for it: that is what the daily budget counts.
    expect((await spent()) - before).toBeCloseTo(0.02);

    test.textModel.says('Prohibido', { reason: 'refused' });
    const refused = await chat.send({ text: 'Dos' });
    expect(refused).toMatchObject({
      error: 'ai.refused',
      answer: { status: 'failed', content: '' },
      credits: { used: 0, left: 100 },
    });
  });

  it('stops before calling anyone without credits or daily budget', async () => {
    const chat = await newChat();
    const today = sql<string>`(now() at time zone 'utc')::date`;
    await people.service((tx) =>
      tx
        .insertInto('app.ai_daily_spend')
        .values({ day: today, spent_usd: '1.99' })
        .onConflict((c) => c.column('day').doUpdateSet({ spent_usd: '1.99' }))
        .execute(),
    );
    const limited = await team.owner.post(chat.path, { text: 'A' }).expect(429);
    expect(limited.body).toMatchObject({ code: 'ai.daily_limit' });

    await forgetSpending();
    test.textModel.says('Caro', { costUsd: 0.05 });
    for (let i = 0; i < 10; i++) await chat.send({ text: 'Otra' });
    expect(await creditsLeft()).toBe(0);
    const calls = test.textModel.chats.length;
    const poor = await team.owner.post(chat.path, { text: 'B' }).expect(402);
    expect(poor.body).toMatchObject({
      code: 'credits.not_enough',
      details: { needed: 10, left: 0 },
    });
    expect(test.textModel.chats).toHaveLength(calls);
    // Neither question was kept.
    expect(await chat.read()).toHaveLength(20);
  });

  it('explains every credit to the owner', async () => {
    const editor = await team.join('editor');
    const chat = await newChat(editor);
    await chat.send({ text: 'Hola' });
    const res = await team.owner.get(`${team.path}/usage/entries`).expect(200);
    const { items } = creditEntriesPageSchema.parse(res.body);
    expect(items.map(({ amount }) => amount)).toEqual([6, -10, 100]);
    expect(items[1].request).toMatchObject({
      kind: 'chat',
      person: { id: editor.id },
      project: { id: brief.projectId },
    });
    expect(items.reduce((sum, { amount }) => sum + amount, 0)).toBe(
      await creditsLeft(),
    );
  });

  it('is private, and only for who can edit', async () => {
    const chat = await newChat();
    const editor = await team.join('editor');
    const viewer = await team.join('viewer');
    await editor.get(chat.path).expect(404);
    await editor.post(chat.path, { text: 'A' }).expect(404);
    await viewer.post(`/projects/${brief.projectId}/conversations`).expect(403);
    await viewer
      .post(`${brief.path}/rewrite`, { text: 'A', tone: 'warm' })
      .expect(403);
    await team.owner.post(`/projects/${brief.projectId}/archive`).expect(200);
    await team.owner.post(chat.path, { text: 'A' }).expect(409);
  });

  it('turns a plan into drafts made with AI', async () => {
    const proposal = [
      { kind: 'copy', title: 'Textos', summary: 'De la landing' },
    ];
    test.textModel.says('Te propongo esto', { proposal });
    const chat = await newChat();
    const { answer } = await chat.send({ text: 'Haz un plan' });
    expect(answer.proposal).toEqual(proposal);

    const path = `/projects/${brief.projectId}/pieces`;
    const body = { pieces: proposal, aiMessageId: answer.id };
    const res = await team.owner.post(path, body).expect(201);
    expect(pieceSchema.array().parse(res.body)[0]).toMatchObject({
      status: 'draft',
      madeWithAi: true,
    });
    const activity = await team.owner.get(`${team.path}/activity`);
    const [latest] = activityPageSchema.parse(activity.body).items;
    expect(latest).toMatchObject({
      type: 'piece.created',
      actor: { kind: 'ai', id: team.owner.id },
    });
    // It has to be their own answer, with pieces in it.
    const editor = await team.join('editor');
    await editor.post(path, body).expect(404);
    test.textModel.says('Mal', { proposal: [{ kind: 'song', title: '' }] });
    const { answer: plain } = await chat.send({ text: 'Otra' });
    expect(plain.proposal).toBeNull();
    await team.owner.post(path, { ...body, aiMessageId: plain.id }).expect(404);
  });

  it('knows what day it is where the person lives', async () => {
    const days: string[] = [];
    // There are 25 hours between them: it is never the same day.
    for (const timezone of ['Pacific/Pago_Pago', 'Pacific/Kiritimati']) {
      await team.owner.patch('/me', { timezone }).expect(200);
      await (await newChat()).send({ text: 'Hola' });
      const { context } = test.textModel.chats.at(-1)!;
      days.push((JSON.parse(context) as { today: string }).today);
    }
    expect(days[0] < days[1]).toBe(true);
  });

  it('closes what a dead process left halfway', async () => {
    test.textModel.waits = true;
    const chat = await newChat();
    const sent = chat.send({ text: 'Hola' });
    await vi.waitFor(async () => expect(await chat.read()).toHaveLength(2));
    const database = test.app.get(DatabaseService);
    await recoverAnswers(database);
    expect(await creditsLeft()).toBe(90);

    await people.service((tx) =>
      tx
        .updateTable('app.ai_requests')
        .set({ created_at: sql<Date>`now() - interval '16 minutes'` })
        .where('finished_at', 'is', null)
        .execute(),
    );
    await recoverAnswers(database);
    await recoverAnswers(database);
    expect(await creditsLeft()).toBe(100);
    const [answer] = await chat.read();
    expect(answer.status).toBe('stopped');
    // If it was alive after all, it does not charge or give back again.
    test.textModel.chats[0].signal.dispatchEvent(new Event('abort'));
    expect((await sent).credits).toEqual({ used: 0, left: 100 });
  });

  it('proposes other texts without changing the piece', async () => {
    const path = `${brief.path}/rewrite`;
    const body = { text: 'Lanzar en marzo', tone: 'bold' };
    const res = await team.owner.post(path, body).expect(200);
    expect(res.body).toEqual({ options: ['A', 'B', 'C'] });
    expect(await creditsLeft()).toBe(99);
    const { body: document } = await team.owner.get(`${brief.path}/document`);
    expect(document).toMatchObject({ revision: 2 });

    quiet();
    test.textModel.options = new Error('Down');
    const failed = await team.owner.post(path, body).expect(502);
    expect(failed.body).toMatchObject({ code: 'ai.failed' });
    expect(await creditsLeft()).toBe(99);
  });

  it('says so while there is no key', async () => {
    quiet();
    test.textModel.ready = false;
    const chat = await newChat();
    const res = await team.owner.post(chat.path, { text: 'A' }).expect(503);
    expect(res.body).toMatchObject({ code: 'ai.unavailable' });
    expect(await creditsLeft()).toBe(100);
  });
});
