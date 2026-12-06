import {
  randomBytes,
  scryptSync,
  createHmac,
  createHash,
  timingSafeEqual,
} from 'node:crypto';
import { fail } from './http.mjs';
export function createAccess(db, password) {
  const salt = randomBytes(16),
    hash = scryptSync(password, salt, 64);
  const tokenHash = (token) =>
    createHmac('sha256', password).update(token).digest('hex');
  const sessionToken = (req) =>
    (req.headers.cookie || '')
      .split(';')
      .map((v) => v.trim())
      .find((v) => v.startsWith('arrecho_session='))
      ?.slice('arrecho_session='.length);
  const authenticated = async (req) => {
    const token = sessionToken(req);
    return (
      token &&
      db.get(
        'SELECT token FROM sessions WHERE token=? AND expires>?',
        tokenHash(token),
        Date.now(),
      )
    );
  };
  async function limited(req, key, max, ms) {
    const ip = process.env.VERCEL
      ? String(
          req.headers['x-vercel-forwarded-for'] || req.socket?.remoteAddress,
        )
      : String(req.socket?.remoteAddress);
    const id = createHash('sha256')
        .update(key + ip)
        .digest('hex'),
      now = Date.now();
    await db.run('DELETE FROM rate_limits WHERE expires<?', now);
    const row = await db.get(
      'INSERT INTO rate_limits VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=rate_limits.count+1 RETURNING count',
      id,
      now + ms,
    );
    if (Number(row.count) > max)
      fail('Demasiados intentos. Intenta más tarde.', 429);
  }
  const verifyPassword = (value) =>
    timingSafeEqual(scryptSync(value, salt, 64), hash);
  return { authenticated, limited, sessionToken, tokenHash, verifyPassword };
}
