import { existsSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
if (existsSync('.env.local')) {
  console.log('.env.local ya existe; no se modificó.');
} else {
  writeFileSync(
    '.env.local',
    `ADMIN_PASSWORD=${randomBytes(24).toString('base64url')}\nDATABASE_PATH=.data/arrecho.sqlite\n`,
    { mode: 0o600 },
  );
  console.log(
    'Acceso privado generado en .env.local. Usa ADMIN_PASSWORD para entrar en /equipo. No publiques este archivo.',
  );
}
