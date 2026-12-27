import {
  PostgresDialect,
  PostgresDriver,
  type CompiledQuery,
  type DatabaseConnection,
  type PostgresDialectConfig,
  type QueryResult,
  type TransactionSettings,
} from 'kysely';

/** How the query that says who is acting starts. See DatabaseService. */
export const IDENTITY = 'select set_config(';

type PostgresConnection = Parameters<PostgresDriver['releaseConnection']>[0];

const ignore = () => {};

/**
 * PostgreSQL with fewer waits. The database is not next to the API, and each
 * answer that is waited for is a trip. Opening a transaction and saying who
 * acts are sent right before the first query, without waiting for them. It
 * needs a pool with `pipeline`.
 *
 * It is safe because PostgreSQL runs them in order. If one of them failed, the
 * next query would fail too: the user of the pool can do nothing by itself.
 */
export class QuickPostgresDialect extends PostgresDialect {
  readonly #config: PostgresDialectConfig;

  constructor(config: PostgresDialectConfig) {
    super(config);
    this.#config = config;
  }

  override createDriver() {
    return new QuickPostgresDriver(this.#config);
  }
}

class QuickPostgresDriver extends PostgresDriver {
  override async acquireConnection(
    ...options: Parameters<PostgresDriver['acquireConnection']>
  ) {
    const connection = await super.acquireConnection(...options);
    return new QuickConnection(connection as PostgresConnection);
  }

  override beginTransaction(
    connection: DatabaseConnection,
    settings: TransactionSettings,
  ) {
    const quick = quickOne(connection);
    quick.onlyReads = settings.accessMode === 'read only';
    super.beginTransaction(quick.real, settings).catch(ignore);
    return Promise.resolve();
  }

  override commitTransaction(connection: DatabaseConnection) {
    const quick = quickOne(connection);
    const committed = super.commitTransaction(quick.real);
    if (!quick.onlyReads) return committed;
    // Nothing can be lost, so whoever asked does not wait for it.
    quick.ending = committed.catch(ignore);
    return Promise.resolve();
  }

  override rollbackTransaction(connection: DatabaseConnection) {
    return super.rollbackTransaction(quickOne(connection).real);
  }

  override releaseConnection(connection: DatabaseConnection) {
    const { real, ending } = quickOne(connection);
    if (!ending) return super.releaseConnection(real);
    // The next one cannot use it until this transaction has really ended: the
    // pooler of Supabase changes the server at that moment.
    void ending.then(() => super.releaseConnection(real));
    return Promise.resolve();
  }
}

/** Every connection of this driver is one. */
const quickOne = (connection: DatabaseConnection) =>
  connection as QuickConnection;

/** Only for one transaction. */
class QuickConnection implements DatabaseConnection {
  onlyReads = false;
  ending?: Promise<void>;

  constructor(readonly real: PostgresConnection) {}

  executeQuery<R>(query: CompiledQuery): Promise<QueryResult<R>> {
    const result = this.real.executeQuery<R>(query);
    if (!query.sql.startsWith(IDENTITY)) return result;
    result.catch(ignore);
    return Promise.resolve({ rows: [] });
  }

  streamQuery<R>(query: CompiledQuery, chunkSize?: number) {
    return this.real.streamQuery<R>(query, chunkSize!);
  }
}
