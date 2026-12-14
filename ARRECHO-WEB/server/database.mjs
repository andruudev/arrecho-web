import { Pool } from 'pg';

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
} = {}) {
  if (!url)
    throw Object.assign(
      Error(
        'Conecta Supabase/Postgres y configura DATABASE_URL (o POSTGRES_URL) en las variables de entorno.',
      ),
      { status: 503, code: 'DATABASE_NOT_CONFIGURED' },
    );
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
