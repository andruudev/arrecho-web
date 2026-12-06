import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDatabase } from './database.mjs';
import { createHandler } from './app.mjs';
import catalog from './catalog.json' with { type: 'json' };

async function invoke(handler, path, method = 'GET', data, cookie = '') {
  const req = {
    url: path,
    method,
    body: data,
    headers: {
      host: 'arrecho.vercel.app',
      origin: 'https://arrecho.vercel.app',
      'content-type': 'application/json',
      cookie,
    },
    socket: { remoteAddress: '127.0.0.1' },
  };
  let status, headers, body;
  const res = {
    headersSent: false,
    writeHead(s, h) {
      status = s;
      headers = h;
      this.headersSent = true;
    },
    end(value) {
      body = JSON.parse(value);
    },
  };
  await handler(req, res);
  return { status, headers, body };
}
test('sessions survive cold starts and parsed function bodies work; password rotation invalidates access', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'arrecho-cold-start-'));
  const path = join(dir, 'test.sqlite');
  let db = await createDatabase({ url: '', vercel: false, path });
  try {
    const opts = {
      catalog,
      password: 'test-private-password-001',
      origin: 'https://arrecho.vercel.app',
      production: true,
    };
    const first = await createHandler({ db, ...opts });
    const login = await invoke(first, '/api/login', 'POST', {
      password: opts.password,
    });
    assert.equal(login.status, 200);
    assert.match(login.headers['Set-Cookie'], /Secure/);
    const cookie = login.headers['Set-Cookie'].split(';')[0];
    await db.close();
    db = await createDatabase({ url: '', vercel: false, path });
    const second = await createHandler({ db, ...opts });
    assert.equal(
      (await invoke(second, '/api/session', 'GET', undefined, cookie)).body
        .authenticated,
      true,
    );
    const rotated = await createHandler({
      db,
      ...opts,
      password: 'changed-private-password-002',
    });
    assert.equal(
      (await invoke(rotated, '/api/session', 'GET', undefined, cookie)).body
        .authenticated,
      false,
    );
  } finally {
    await db.close();
    await rm(dir, { recursive: true, force: true });
  }
});
test('login throttling is shared between handler instances', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'arrecho-ratelimit-'));
  const db = await createDatabase({
    url: '',
    vercel: false,
    path: join(dir, 'test.sqlite'),
  });
  try {
    const opts = { db, catalog, password: 'test-private-password-003' };
    const a = await createHandler(opts),
      b = await createHandler(opts);
    for (let n = 0; n < 8; n++)
      assert.equal(
        (
          await invoke(n % 2 ? a : b, '/api/login', 'POST', {
            password: 'incorrect',
          })
        ).status,
        401,
      );
    assert.equal(
      (await invoke(b, '/api/login', 'POST', { password: opts.password }))
        .status,
      429,
    );
  } finally {
    await db.close();
    await rm(dir, { recursive: true, force: true });
  }
});
test('Vercel refuses local SQLite when no persistent database is configured', async () => {
  await assert.rejects(
    createDatabase({ url: '', vercel: true }),
    (e) => e.status === 503 && e.code === 'DATABASE_NOT_CONFIGURED',
  );
});
test('Vercel rewrite reaches real session and login endpoints with parsed JSON bodies', async () => {
  const { createVercelHandler } = await import('./vercel-handler.mjs');
  const dir = await mkdtemp(join(tmpdir(), 'arrecho-vercel-route-'));
  const db = await createDatabase({
    url: '',
    vercel: false,
    path: join(dir, 'test.sqlite'),
  });
  try {
    const password = 'private-vercel-test-password';
    const handler = createVercelHandler(() =>
      createHandler({
        db,
        catalog,
        password,
        origin: 'https://arrecho.vercel.app/',
      }),
    );
    const session = await invoke(handler, '/api?route=session');
    assert.equal(session.status, 200);
    assert.equal(session.body.authenticated, false);
    const login = await invoke(handler, '/api?route=login', 'POST', {
      password,
    });
    assert.equal(login.status, 200);
    const cookie = login.headers['Set-Cookie'].split(';')[0];
    const admin = await invoke(
      handler,
      '/api?route=admin%2Fdata',
      'GET',
      undefined,
      cookie,
    );
    assert.equal(admin.status, 200);
    assert.ok(Array.isArray(admin.body.inventory));
    assert.equal(admin.body.orders.length, 0);
  } finally {
    await db.close();
    await rm(dir, { recursive: true, force: true });
  }
});
test('Postgres initialization enables RLS on customer, session and inventory tables without public policies', async () => {
  const statements = [];
  const tx = {
    async exec(sql) {
      statements.push(sql);
    },
    async run() {
      return { changes: 1 };
    },
  };
  await createHandler({
    db: { dialect: 'postgres', transaction: (fn) => fn(tx) },
    catalog,
    password: 'private-supabase-test-password',
  });
  const sql = statements.join('\n');
  for (const table of ['inventory', 'orders', 'sessions', 'rate_limits'])
    assert.match(
      sql,
      new RegExp(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY`),
    );
  assert.doesNotMatch(sql, /CREATE POLICY/i);
});
