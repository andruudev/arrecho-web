import { test } from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/index.js';
test('Vercel entry point returns actionable JSON instead of HTML when database is missing', async () => {
  const saved = {
    VERCEL: process.env.VERCEL,
    DATABASE_URL: process.env.DATABASE_URL,
    POSTGRES_URL: process.env.POSTGRES_URL,
  };
  try {
    process.env.VERCEL = '1';
    delete process.env.DATABASE_URL;
    delete process.env.POSTGRES_URL;
    let status, data, headers;
    await handler(
      { url: '/api?route=session' },
      {
        headersSent: false,
        writeHead(s, h) {
          status = s;
          headers = h;
          this.headersSent = true;
        },
        end(s) {
          data = JSON.parse(s);
        },
      },
    );
    assert.equal(status, 503);
    assert.equal(data.code, 'DATABASE_NOT_CONFIGURED');
    assert.match(headers['Content-Type'], /application\/json/);
    assert.match(data.error, /DATABASE_URL/);
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
