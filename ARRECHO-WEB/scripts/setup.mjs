import { existsSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
if (existsSync('.env.local')) {
  console.log('.env.local ya existe; no se modificó.');
} else {
  writeFileSync(
    '.env.local',
    `ADMIN_PASSWORD=${randomBytes(24).toString('base64url')}\n# Pega aquí la URI Transaction Pooler de Supabase (puerto 6543):\nDATABASE_URL=\n`,
    { mode: 0o600 },
  );
  console.log(
    'Archivo .env.local creado con ADMIN_PASSWORD. Completa DATABASE_URL con tu URI de Supabase antes de iniciar `npm run api`. No publiques este archivo.',
  );
}
