import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

// The application uses positional ? parameters; only controlled SQL reaches here.
export const postgresSql = (sql) => {
  let i = 0;
  return sql.replace(/\?/g, () => `$${++i}`);
};
function postgresQueries(client) {
  return {
    async all(sql, ...args) {
      return (await client.query(postgresSql(sql), args)).rows;
    },
    async get(sql, ...args) {
      return (await client.query(postgresSql(sql), args)).rows[0];
    },
    async run(sql, ...args) {
      return { changes: (await client.query(postgresSql(sql), args)).rowCount };
    },
    async exec(sql) {
      await client.query(sql);
    },
  };
}
export async function createDatabase({
  url = process.env.DATABASE_URL || process.env.POSTGRES_URL,
  path = process.env.DATABASE_PATH || '.data/arrecho.sqlite',
  vercel = Boolean(process.env.VERCEL),
} = {}) {
  if (url) {
    const { Pool } = await import('pg');
    const pool = new Pool({
      connectionString: url,
      max: 3,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 10000,
    });
    pool.on('error', () =>
      console.error('Se perdió una conexión con Postgres.'),
    );
    return {
      dialect: 'postgres',
      ...postgresQueries(pool),
      async transaction(fn) {
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          // Serialize order writes across function instances, not just within one process.
          await client.query('SELECT pg_advisory_xact_lock(875329411)');
          const result = await fn(postgresQueries(client));
          await client.query('COMMIT');
          return result;
        } catch (e) {
          await client.query('ROLLBACK');
          throw e;
        } finally {
          client.release();
        }
      },
      async close() {
        await pool.end();
      },
    };
  }
  if (vercel)
    throw Object.assign(
      Error(
        'Conecta Postgres y configura DATABASE_URL en Vercel. SQLite local no puede guardar pedidos en este despliegue.',
      ),
      { status: 503, code: 'DATABASE_NOT_CONFIGURED' },
    );
  const { DatabaseSync } = await import('node:sqlite');
  const file = resolve(path);
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
  const direct = {
    async all(sql, ...args) {
      return db.prepare(sql).all(...args);
    },
    async get(sql, ...args) {
      return db.prepare(sql).get(...args);
    },
    async run(sql, ...args) {
      return db.prepare(sql).run(...args);
    },
    async exec(sql) {
      db.exec(sql);
    },
  };
  let queue = Promise.resolve();
  const enqueue = (fn) => {
    const result = queue.then(fn);
    queue = result.catch(() => {});
    return result;
  };
  return {
    all: (...a) => enqueue(() => direct.all(...a)),
    get: (...a) => enqueue(() => direct.get(...a)),
    run: (...a) => enqueue(() => direct.run(...a)),
    exec: (sql) => enqueue(() => direct.exec(sql)),
    transaction: (fn) =>
      enqueue(async () => {
        db.exec('BEGIN IMMEDIATE');
        try {
          const result = await fn(direct);
          db.exec('COMMIT');
          return result;
        } catch (e) {
          db.exec('ROLLBACK');
          throw e;
        }
      }),
    close: () => enqueue(() => db.close()),
  };
}
