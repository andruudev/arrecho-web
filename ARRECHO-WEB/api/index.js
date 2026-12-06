import catalog from '../server/catalog.json' with { type: 'json' };
import { createDatabase } from '../server/database.mjs';
import { createHandler } from '../server/app.mjs';
import { createVercelHandler } from '../server/vercel-handler.mjs';

export default createVercelHandler(async () => {
  const db = await createDatabase();
  try {
    return await createHandler({
      db,
      catalog,
      password: process.env.ADMIN_PASSWORD,
      production: true,
    });
  } catch (e) {
    await db.close();
    throw e;
  }
});
