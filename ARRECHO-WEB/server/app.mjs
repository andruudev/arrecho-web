import { randomBytes } from 'node:crypto';
import { fail, json, body } from './http.mjs';
export { fail, json } from './http.mjs';
import { createAccess } from './access.mjs';
import { formatOrderMessage } from '../src/data/order-message.mjs';
import {
  isValidImageId,
  personalizationLimits,
} from '../src/data/personalization.mjs';
import {
  requirements,
  hydrateItems,
  quoteOrder,
  nextStatuses,
} from './domain.mjs';

const clean = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const record = (row) => ({
  id: row.id,
  created: row.created,
  status: row.status,
  paid: Boolean(row.paid),
  ...JSON.parse(row.data),
});
const DATA_URL_RE =
  /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/;

export async function createHandler({
  db,
  catalog,
  password,
  origin = process.env.PUBLIC_ORIGIN,
  production = process.env.NODE_ENV === 'production',
  initialStock = 30,
}) {
  if (!password || password.length < 12)
    throw Object.assign(
      Error(
        'Configura ADMIN_PASSWORD (mínimo 12 caracteres) en las variables de entorno del servidor.',
      ),
      { status: 503, code: 'ADMIN_NOT_CONFIGURED' },
    );
  await db.transaction(async (tx) => {
    await tx.exec(`CREATE TABLE IF NOT EXISTS inventory(sku TEXT PRIMARY KEY,name TEXT NOT NULL,quantity INTEGER NOT NULL CHECK(quantity>=0));
 CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY,idempotency TEXT UNIQUE NOT NULL,created TEXT NOT NULL,status TEXT NOT NULL,paid INTEGER NOT NULL DEFAULT 0,data TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,expires BIGINT NOT NULL);
 CREATE TABLE IF NOT EXISTS rate_limits(key TEXT PRIMARY KEY,count INTEGER NOT NULL,expires BIGINT NOT NULL);
 CREATE TABLE IF NOT EXISTS custom_images(id TEXT PRIMARY KEY,created TEXT NOT NULL,mime TEXT NOT NULL,data TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS app_meta(key TEXT PRIMARY KEY,value TEXT NOT NULL);`);
    // Supabase exposes public-schema tables through its Data API.
    // No browser policies: only the owning backend role may access these tables.
    await tx.exec(`
 ALTER TABLE inventory ENABLE ROW LEVEL SECURITY;
 ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
 ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
 ALTER TABLE rate_limits ENABLE ROW LEVEL SECURITY;
 ALTER TABLE custom_images ENABLE ROW LEVEL SECURITY;
 ALTER TABLE app_meta ENABLE ROW LEVEL SECURITY;
 `);
    for (const t of catalog.totes)
      for (const v of catalog.variants)
        await tx.run(
          'INSERT INTO inventory VALUES(?,?,?) ON CONFLICT(sku) DO NOTHING',
          `${t.id}:${v}`,
          `${t.name} · ${v}`,
          initialStock,
        );
    for (const p of [...catalog.pines, ...catalog.extras])
      await tx.run(
        'INSERT INTO inventory VALUES(?,?,?) ON CONFLICT(sku) DO NOTHING',
        p.id,
        p.name,
        initialStock,
      );
    if (initialStock > 0) {
      const seeded = await tx.get(
        'SELECT value FROM app_meta WHERE key=?',
        'initial_stock_v1',
      );
      if (!seeded) {
        await tx.run(
          'UPDATE inventory SET quantity=? WHERE quantity=0',
          initialStock,
        );
        await tx.run(
          'INSERT INTO app_meta VALUES(?,?) ON CONFLICT(key) DO NOTHING',
          'initial_stock_v1',
          new Date().toISOString(),
        );
      }
    }
  });
  let allowedOrigin;
  try {
    allowedOrigin = origin ? new URL(origin).origin : undefined;
  } catch {
    throw Object.assign(
      Error(
        'Configura PUBLIC_ORIGIN como una URL válida, por ejemplo https://arrecho.vercel.app.',
      ),
      { status: 503, code: 'ORIGIN_NOT_CONFIGURED' },
    );
  }
  const { authenticated, limited, sessionToken, tokenHash, verifyPassword } =
    createAccess(db, password);
  return async function handler(req, res) {
    try {
      const path = new URL(req.url, 'http://localhost').pathname.replace(
        /\/$/,
        '',
      );
      const method = req.method;
      if (!['GET', 'HEAD'].includes(method)) {
        const allowed = new Set(
          allowedOrigin
            ? [allowedOrigin]
            : [`http://${req.headers.host}`, `https://${req.headers.host}`],
        );
        if (!req.headers.origin || !allowed.has(req.headers.origin))
          fail('Origen no permitido.', 403);
        if (!req.headers['content-type']?.startsWith('application/json'))
          fail('Se requiere JSON.', 415);
      }
      if (path === '/api/stock' && method === 'GET')
        return json(res, 200, {
          inventory: await db.all(
            'SELECT sku,quantity FROM inventory ORDER BY sku',
          ),
        });
      if (path.startsWith('/api/images/') && method === 'GET') {
        const id = path.slice('/api/images/'.length);
        if (!isValidImageId(id)) fail('Imagen no encontrada.', 404);
        const row = await db.get(
          'SELECT mime,data FROM custom_images WHERE id=?',
          id,
        );
        if (!row) fail('Imagen no encontrada.', 404);
        const buf = Buffer.from(row.data, 'base64');
        res.writeHead(200, {
          'Content-Type': row.mime,
          'Content-Length': String(buf.length),
          'Cache-Control': 'public, max-age=31536000, immutable',
          'X-Content-Type-Options': 'nosniff',
        });
        res.end(buf);
        return;
      }
      if (path === '/api/images' && method === 'POST') {
        await limited(req, 'images', 40, 60 * 60 * 1000);
        const raw = await body(req);
        if (
          typeof raw.dataUrl !== 'string' ||
          raw.dataUrl.length > personalizationLimits.maxImageDataUrl
        )
          fail('La imagen supera el tamaño permitido (máximo ~250 KB).');
        const match = DATA_URL_RE.exec(raw.dataUrl);
        if (!match) fail('Formato inválido. Usa una imagen PNG, JPG o WebP.');
        const [, mime, base64] = match;
        const id = 'IMG-' + randomBytes(10).toString('hex').toUpperCase();
        await db.run(
          'INSERT INTO custom_images VALUES(?,?,?,?)',
          id,
          new Date().toISOString(),
          mime,
          base64,
        );
        return json(res, 200, { id });
      }
      if (path === '/api/session' && method === 'GET')
        return json(res, 200, {
          authenticated: Boolean(await authenticated(req)),
        });
      if (path === '/api/login' && method === 'POST') {
        await limited(req, 'login', 8, 15 * 60 * 1000);
        const data = await body(req);
        if (!verifyPassword(clean(data.password, 512)))
          fail('Contraseña incorrecta.', 401);
        await db.run('DELETE FROM sessions WHERE expires<?', Date.now());
        const token = randomBytes(32).toString('hex');
        await db.run(
          'INSERT INTO sessions VALUES(?,?)',
          tokenHash(token),
          Date.now() + 8 * 60 * 60 * 1000,
        );
        return json(
          res,
          200,
          { ok: true },
          {
            'Set-Cookie': `arrecho_session=${token}; HttpOnly; SameSite=Strict; Path=/api; Max-Age=28800${production ? '; Secure' : ''}`,
          },
        );
      }
      if (path === '/api/logout' && method === 'POST') {
        const token = sessionToken(req);
        if (token)
          await db.run('DELETE FROM sessions WHERE token=?', tokenHash(token));
        return json(
          res,
          200,
          { ok: true },
          {
            'Set-Cookie': `arrecho_session=; HttpOnly; SameSite=Strict; Path=/api; Max-Age=0${production ? '; Secure' : ''}`,
          },
        );
      }
      if (path === '/api/orders' && method === 'POST') {
        await limited(req, 'orders', 30, 60 * 60 * 1000);
        const raw = await body(req);
        if (
          typeof raw.idempotency !== 'string' ||
          !/^[\w-]{16,80}$/.test(raw.idempotency)
        )
          fail('Identificador de pedido inválido.');
        const result = await db.transaction(async (tx) => {
          const existing = await tx.get(
            'SELECT * FROM orders WHERE idempotency=?',
            raw.idempotency,
          );
          if (existing) {
            if (existing.status === 'cancelado')
              fail(
                'Este pedido fue cancelado. Vuelve a prepararlo para crear uno nuevo.',
                409,
              );
            return record(existing);
          }
          if (
            raw.coupon !== undefined &&
            (typeof raw.coupon !== 'string' || raw.coupon.length > 32)
          )
            fail('Código de descuento inválido.');
          if (!['stand', 'home'].includes(raw.delivery))
            fail('Entrega inválida.');
          const c = raw.customer || {},
            customer = {
              name: clean(c.name, 100),
              phone: clean(c.phone, 30),
              address: clean(c.address, 300),
              reference: clean(c.reference, 300),
            };
          if (!customer.name) fail('Escribe tu nombre.');
          if (!/^[+\d\s()-]{7,20}$/.test(customer.phone))
            fail('Escribe un número de WhatsApp válido.');
          if (
            raw.delivery === 'home' &&
            (!customer.address || !customer.reference)
          )
            fail('Completa la dirección y referencia para el envío.');
          if (raw.delivery === 'stand') {
            customer.address = '';
            customer.reference = '';
          }
          let items;
          try {
            items = hydrateItems(raw.items, catalog);
          } catch (e) {
            fail(e.message);
          }
          const pricing = quoteOrder(
            items,
            raw.delivery,
            catalog.config,
            raw.coupon || '',
          );
          if (['invalid', 'minimum'].includes(pricing.couponStatus))
            fail(pricing.couponMessage);
          const need = requirements(items);
          // Conditional updates reserve each SKU atomically, even alongside admin edits.
          for (const [sku, n] of Object.entries(need)) {
            const change = await tx.run(
              'UPDATE inventory SET quantity=quantity-? WHERE sku=? AND quantity>=?',
              n,
              sku,
              n,
            );
            if (!change.changes) {
              const stock = await tx.get(
                'SELECT name FROM inventory WHERE sku=?',
                sku,
              );
              fail(
                `No hay suficiente stock de ${stock?.name || sku}. Ajusta tu carrito o consulta por WhatsApp.`,
                409,
              );
            }
          }
          const order = {
            id: 'ARR-' + randomBytes(6).toString('hex').toUpperCase(),
            created: new Date().toISOString(),
            status: 'nuevo',
            paid: false,
            customer,
            items,
            delivery: raw.delivery,
            totals: pricing,
          };
          await tx.run(
            'INSERT INTO orders VALUES(?,?,?,?,?,?)',
            order.id,
            raw.idempotency,
            order.created,
            order.status,
            0,
            JSON.stringify({
              customer,
              items,
              delivery: order.delivery,
              totals: order.totals,
            }),
          );
          return order;
        });
        return json(res, 200, {
          id: result.id,
          message: formatOrderMessage(result, catalog.config),
          totals: result.totals,
          items: result.items,
        });
      }
      if (path.startsWith('/api/admin/')) {
        if (!(await authenticated(req)))
          fail('Inicia sesión para continuar.', 401);
        if (path === '/api/admin/data' && method === 'GET')
          return json(res, 200, {
            orders: (
              await db.all(
                'SELECT * FROM orders ORDER BY created DESC LIMIT 500',
              )
            ).map(record),
            inventory: await db.all('SELECT * FROM inventory ORDER BY name'),
          });
        if (path === '/api/admin/restock' && method === 'POST') {
          const raw = await body(req);
          const min = Number.isInteger(raw.minimum) ? raw.minimum : 30;
          if (min < 1 || min > 1000) fail('Cantidad inválida.');
          await db.run(
            'UPDATE inventory SET quantity=GREATEST(quantity,?)',
            min,
          );
          return json(res, 200, { ok: true });
        }
        if (path === '/api/admin/stock' && method === 'PATCH') {
          const raw = await body(req);
          if (
            !Number.isInteger(raw.quantity) ||
            raw.quantity < 0 ||
            raw.quantity > 100000
          )
            fail('Stock inválido.');
          if (!Number.isInteger(raw.expected) || raw.expected < 0)
            fail('Versión de stock inválida.');
          const update = await db.run(
            'UPDATE inventory SET quantity=? WHERE sku=? AND quantity=?',
            raw.quantity,
            String(raw.sku),
            raw.expected,
          );
          if (!update.changes)
            fail(
              'El inventario cambió desde tu última consulta. Actualiza el panel antes de guardar.',
              409,
            );
          return json(res, 200, { ok: true });
        }
        if (path === '/api/admin/order' && method === 'PATCH') {
          const raw = await body(req);
          await db.transaction(async (tx) => {
            const row = await tx.get('SELECT * FROM orders WHERE id=?', raw.id);
            if (!row) fail('Pedido no encontrado.', 404);
            if (raw.status !== undefined && raw.status !== row.status) {
              if (!nextStatuses[row.status]?.includes(raw.status))
                fail('Cambio de estado no permitido.', 409);
              if (raw.status === 'cancelado')
                for (const [sku, n] of Object.entries(
                  requirements(JSON.parse(row.data).items),
                ))
                  await tx.run(
                    'UPDATE inventory SET quantity=quantity+? WHERE sku=?',
                    n,
                    sku,
                  );
              await tx.run(
                'UPDATE orders SET status=? WHERE id=?',
                raw.status,
                row.id,
              );
            }
            if (raw.paid !== undefined) {
              if (typeof raw.paid !== 'boolean') fail('Pago inválido.');
              await tx.run(
                'UPDATE orders SET paid=? WHERE id=?',
                Number(raw.paid),
                row.id,
              );
            }
          });
          return json(res, 200, { ok: true });
        }
      }
      fail('Ruta no encontrada.', 404);
    } catch (e) {
      if (!e.status) console.error('Error interno en API:', e.code || e.name);
      if (!res.headersSent)
        json(res, e.status || 500, {
          error: e.status
            ? e.message
            : 'No se pudo procesar la solicitud. Intenta nuevamente.',
        });
    }
  };
}
