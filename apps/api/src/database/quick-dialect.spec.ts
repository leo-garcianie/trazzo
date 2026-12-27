import { Kysely, sql } from 'kysely';
import { DatabaseService } from './database.service.js';
import { QuickPostgresDialect } from './quick-dialect.js';
import type { Database } from './schema.js';
import { sendTogether } from './send-together.js';

/** A server that answers only when the test says so. */
function openDatabase() {
  const sent: string[] = [];
  const waiting: { text: string; answer: (error?: Error) => void }[] = [];
  const release = vi.fn();
  const client = {
    release,
    query: (text: string) => {
      sent.push(text.split(' ')[0]);
      return new Promise((resolve, reject) => {
        const command = text.toUpperCase();
        waiting.push({
          text,
          answer: (error) =>
            error ? reject(error) : resolve({ command, rowCount: 0, rows: [] }),
        });
      });
    },
  };
  const pool = {
    connect: () => Promise.resolve(client),
    end: () => Promise.resolve(),
    options: {},
  };
  const dialect = new QuickPostgresDialect({ pool: pool as never });
  const database = new DatabaseService(new Kysely<Database>({ dialect }));
  const settle = () => new Promise((resolve) => setTimeout(resolve));
  return { database, sent, waiting, release, settle };
}

const session = { profileId: 'p1' } as never;

describe('QuickPostgresDialect', () => {
  it('sends the first query without waiting for who acts', async () => {
    const { database, sent, settle } = openDatabase();
    void database.read(session, (tx) => sql`table x`.execute(tx));
    await settle();
    expect(sent).toEqual(['start', 'select', 'table']);
  });

  it('gives the connection back only when what was read has ended', async () => {
    const { database, waiting, release, settle } = openDatabase();
    const read = database.read(session, (tx) => sql`table x`.execute(tx));
    await settle();
    waiting.splice(0).forEach(({ answer }) => answer());
    await read;
    expect(waiting.map(({ text }) => text)).toEqual(['commit']);
    expect(release).not.toHaveBeenCalled();
    waiting[0].answer();
    await settle();
    expect(release).toHaveBeenCalledOnce();
  });

  it('waits until a change is saved', async () => {
    const { database, waiting, settle } = openDatabase();
    const done = vi.fn();
    void database
      .actAs({ role: 'app_service' }, (tx) => sql`table x`.execute(tx))
      .then(done);
    await settle();
    waiting.splice(0).forEach(({ answer }) => answer());
    await settle();
    expect(done).not.toHaveBeenCalled();
    waiting[0].answer();
    await settle();
    expect(done).toHaveBeenCalledOnce();
  });

  it('fails if it could not say who acts', async () => {
    const { database, waiting, settle } = openDatabase();
    const read = database.read(session, (tx) => sql`table x`.execute(tx));
    const failed = expect(read).rejects.toThrow('aborted');
    await settle();
    const [begin, identity, query] = waiting.splice(0);
    begin.answer();
    identity.answer(new Error('no such role'));
    query.answer(new Error('aborted'));
    await settle();
    expect(waiting.map(({ text }) => text)).toEqual(['rollback']);
    waiting[0].answer();
    await failed;
  });

  it('sends several queries in one trip, and fails with the first error', async () => {
    const { database, sent, waiting, settle } = openDatabase();
    const saved = database.actAs({ role: 'app_service' }, (tx) =>
      sendTogether(
        tx,
        ['one', 'two', 'three'].map((text) => ({
          compile: () => sql.raw(text).compile(tx),
        })),
      ),
    );
    const failed = expect(saved).rejects.toThrow('duplicate');
    await settle();
    expect(sent).toEqual(['start', 'select', 'one', 'two', 'three']);
    const [begin, identity, one, two, three] = waiting.splice(0);
    [begin, identity, one].forEach(({ answer }) => answer());
    two.answer(new Error('duplicate'));
    three.answer(new Error('aborted'));
    await settle();
    expect(waiting.map(({ text }) => text)).toEqual(['rollback']);
    waiting[0].answer();
    await failed;
  });
});
