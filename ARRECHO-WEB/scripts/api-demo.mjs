import http from 'node:http';
import { fileURLToPath } from 'node:url';
import catalog from '../server/catalog.json' with { type: 'json' };
import { createDatabase } from '../server/database.mjs';
import { createHandler } from '../server/app.mjs';

if (process.env.VERCEL || process.env.NODE_ENV === 'production')
  throw Error('El stock ficticio solo está permitido en desarrollo local.');

// Never use DATABASE_URL, POSTGRES_URL or the normal DATABASE_PATH here.
const db = await createDatabase({
  url: '',
  vercel: false,
  path: fileURLToPath(new URL('../.data/compras-demo.sqlite', import.meta.url)),
});
const handler = await createHandler({
  db,
  catalog,
  password: process.env.ADMIN_PASSWORD,
  origin: 'http://127.0.0.1:4321',
  production: false,
});
const server = http.createServer(handler);
server.once('error', async (error) => {
  await db.close();
  console.error(
    error.code === 'EADDRINUSE'
      ? 'El puerto 4322 ya está ocupado. No se modificó el stock. Revisa qué API está en ejecución.'
      : 'No se pudo iniciar la API de pruebas.',
  );
  process.exitCode = 1;
});
server.listen(4322, '127.0.0.1', async () => {
  try {
    const skus = [
      ...catalog.totes.flatMap((tote) =>
        catalog.variants.map((variant) => `${tote.id}:${variant}`),
      ),
      ...catalog.pines.map((pin) => pin.id),
      ...catalog.extras.map((extra) => extra.id),
    ];
    await db.transaction(async (tx) => {
      for (const sku of skus)
        await tx.run(
          'UPDATE inventory SET quantity=MAX(quantity,50) WHERE sku=?',
          sku,
        );
    });
    console.log(
      `MODO PRUEBAS: ${skus.length} SKU con al menos 50 unidades ficticias.`,
    );
    console.log('Base separada: .data/compras-demo.sqlite. No usa Postgres.');
    console.log(
      'Tienda: http://127.0.0.1:4321 (npm run dev en otra terminal).',
    );
    console.log('API de pruebas lista en puerto 4322. Usa datos ficticios.');
  } catch {
    console.error('No se pudo cargar el inventario de pruebas.');
    server.close(async () => {
      await db.close();
      process.exitCode = 1;
    });
  }
});
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, () =>
    server.close(async () => {
      await db.close();
      process.exit(0);
    }),
  );
