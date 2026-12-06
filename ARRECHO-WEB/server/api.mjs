import http from 'node:http';
import catalog from './catalog.json' with { type: 'json' };
import { createDatabase } from './database.mjs';
import { createHandler } from './app.mjs';
const db = await createDatabase();
const handler = await createHandler({
  db,
  catalog,
  password: process.env.ADMIN_PASSWORD,
});
const server = http.createServer(handler);
server.listen(
  Number(process.env.API_PORT || 4322),
  process.env.API_HOST || '127.0.0.1',
  () => console.log('API Arrecho lista en puerto ' + server.address().port),
);
