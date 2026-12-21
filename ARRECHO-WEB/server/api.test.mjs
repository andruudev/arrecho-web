import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { randomBytes } from 'node:crypto';
import catalog from './catalog.json' with { type: 'json' };
import { createMemoryDatabase } from './memory-db.mjs';
import { createHandler } from './app.mjs';

test(
  'API protects admin, reserves atomically, deduplicates retries and restores cancelled stock',
  { timeout: 20000 },
  async () => {
    const password = randomBytes(24).toString('hex');
    const db = createMemoryDatabase();
    const handler = await createHandler({
      db,
      catalog,
      password,
      production: false,
      initialStock: 0,
    });
    const server = http.createServer(handler);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    try {
      const origin = `http://127.0.0.1:${port}`;
      let cookie = '';
      async function call(
        path,
        method = 'GET',
        data,
        admin = false,
        requestOrigin = origin,
      ) {
        const r = await fetch(origin + '/api' + path, {
          method,
          headers: {
            Origin: requestOrigin,
            'Content-Type': 'application/json',
            ...(admin ? { Cookie: cookie } : {}),
          },
          ...(data ? { body: JSON.stringify(data) } : {}),
        });
        return {
          status: r.status,
          data: await r.json(),
          cookie: r.headers.get('set-cookie'),
        };
      }
      assert.equal((await call('/admin/data')).status, 401);
      assert.equal(
        (
          await call(
            '/login',
            'POST',
            { password },
            false,
            'https://attacker.example',
          )
        ).status,
        403,
      );
      assert.equal(
        (await call('/login', 'POST', { password: 'wrong' })).status,
        401,
      );
      const login = await call('/login', 'POST', { password });
      assert.equal(login.status, 200);
      cookie = login.cookie.split(';')[0];
      assert.match(login.cookie, /HttpOnly/);
      for (const [sku, quantity] of [
        ['de-ley:Crudo natural', 2],
        ['sol', 6],
      ])
        assert.equal(
          (
            await call(
              '/admin/stock',
              'PATCH',
              { sku, quantity, expected: 0 },
              true,
            )
          ).status,
          200,
        );
      assert.equal(
        (
          await call(
            '/admin/stock',
            'PATCH',
            { sku: 'sol', quantity: 20, expected: 0 },
            true,
          )
        ).status,
        409,
      );
      const payload = {
        idempotency: randomBytes(16).toString('hex'),
        delivery: 'home',
        customer: {
          name: 'Prueba',
          phone: '0991234567',
          address: 'Dirección de prueba',
          reference: 'Referencia',
        },
        items: [
          {
            key: 'test',
            toteId: 'de-ley',
            variant: 'Crudo natural',
            price: 0,
            quantity: 2,
            pins: [{ id: 'sol', quantity: 3, position: 'Centro', price: 0 }],
          },
        ],
      };
      const invalid = await call('/orders', 'POST', {
        ...payload,
        idempotency: randomBytes(16).toString('hex'),
        coupon: 'INVENTADO',
      });
      assert.equal(invalid.status, 400);
      assert.equal(
        (await call('/stock')).data.inventory.find((s) => s.sku === 'sol')
          .quantity,
        6,
      );
      const order = await call('/orders', 'POST', payload);
      assert.equal(order.status, 200);
      assert.equal(order.data.totals.total, 37);
      const retry = await call('/orders', 'POST', payload);
      assert.equal(retry.data.id, order.data.id);
      assert.equal(
        (
          await call('/orders', 'POST', {
            ...payload,
            idempotency: randomBytes(16).toString('hex'),
          })
        ).status,
        409,
      );
      let stock = (await call('/stock')).data.inventory;
      assert.equal(stock.find((s) => s.sku === 'sol').quantity, 0);
      assert.equal(
        (
          await call(
            '/admin/order',
            'PATCH',
            { id: order.data.id, status: 'entregado' },
            true,
          )
        ).status,
        409,
      );
      assert.equal(
        (
          await call(
            '/admin/order',
            'PATCH',
            { id: order.data.id, status: 'cancelado' },
            true,
          )
        ).status,
        200,
      );
      await call(
        '/admin/order',
        'PATCH',
        { id: order.data.id, status: 'cancelado' },
        true,
      );
      stock = (await call('/stock')).data.inventory;
      assert.equal(stock.find((s) => s.sku === 'sol').quantity, 6);
      assert.equal((await call('/orders', 'POST', payload)).status, 409);
      const second = await call('/orders', 'POST', {
        ...payload,
        idempotency: randomBytes(16).toString('hex'),
      });
      assert.equal(second.status, 200);
      for (const status of ['confirmado', 'preparado', 'entregado'])
        assert.equal(
          (
            await call(
              '/admin/order',
              'PATCH',
              { id: second.data.id, status },
              true,
            )
          ).status,
          200,
        );
      assert.equal(
        (
          await call(
            '/admin/order',
            'PATCH',
            { id: second.data.id, paid: true },
            true,
          )
        ).status,
        200,
      );
      const admin = (await call('/admin/data', 'GET', undefined, true)).data;
      assert.equal(admin.orders.length, 2);
      assert.equal(
        admin.orders.find((o) => o.id === second.data.id).paid,
        true,
      );
      for (const [sku, quantity] of [
        ['tu-frase:Crudo natural', 1],
        ['tu-pin', 3],
      ])
        assert.equal(
          (
            await call(
              '/admin/stock',
              'PATCH',
              { sku, quantity, expected: 0 },
              true,
            )
          ).status,
          200,
        );
      const customized = await call('/orders', 'POST', {
        ...payload,
        idempotency: randomBytes(16).toString('hex'),
        delivery: 'stand',
        items: [
          {
            key: 'custom-test',
            toteId: 'tu-frase',
            variant: 'Crudo natural',
            quantity: 1,
            customText: 'Mi ñaño & yo',
            pins: [
              {
                id: 'tu-pin',
                quantity: 3,
                text: 'Full amor',
                position: 'Centro',
              },
            ],
          },
        ],
      });
      assert.equal(customized.status, 200);
      assert.equal(customized.data.totals.total, 17);
      assert.match(customized.data.message, /Frase de la tote: «Mi ñaño & yo»/);
      assert.match(customized.data.message, /«Full amor»/);
      const saved = (
        await call('/admin/data', 'GET', undefined, true)
      ).data.orders.find((o) => o.id === customized.data.id);
      assert.equal(saved.items[0].customText, 'Mi ñaño & yo');
      assert.equal(saved.items[0].pins[0].text, 'Full amor');
      assert.equal(
        (
          await call(
            '/admin/order',
            'PATCH',
            { id: customized.data.id, status: 'cancelado' },
            true,
          )
        ).status,
        200,
      );
      assert.equal(
        (await call('/stock')).data.inventory.find((s) => s.sku === 'tu-pin')
          .quantity,
        3,
      );
      for (const [sku, quantity] of [
        ['de-ley:Crudo natural', 2],
        ['sol', 6],
      ]) {
        const current = (await call('/stock')).data.inventory.find(
          (s) => s.sku === sku,
        ).quantity;
        assert.equal(
          (
            await call(
              '/admin/stock',
              'PATCH',
              { sku, quantity, expected: current },
              true,
            )
          ).status,
          200,
        );
      }
      const discounted = await call('/orders', 'POST', {
        ...payload,
        idempotency: randomBytes(16).toString('hex'),
        coupon: 'ismac',
        total: 0,
        discount: 1000,
      });
      assert.equal(discounted.status, 200);
      assert.equal(discounted.data.totals.total, 33.6);
      assert.equal(discounted.data.totals.promotionDiscount, 3.4);
      assert.match(discounted.data.message, /ISMAC/);
      assert.match(discounted.data.message, /33,60/);
      const savedDiscount = (
        await call('/admin/data', 'GET', undefined, true)
      ).data.orders.find((o) => o.id === discounted.data.id);
      assert.equal(savedDiscount.totals.couponCode, 'ISMAC');
      assert.equal(savedDiscount.totals.discount, 5.4);
      await call('/logout', 'POST', {}, true);
      assert.equal(
        (await call('/admin/data', 'GET', undefined, true)).status,
        401,
      );
    } finally {
      await new Promise((resolve) => server.close(resolve));
      await db.close();
    }
  },
);

test('API seeds initial stock, stores custom images, requires stand WhatsApp and restocks', async () => {
  const password = randomBytes(24).toString('hex');
  const db = createMemoryDatabase();
  const handler = await createHandler({
    db,
    catalog,
    password,
    production: false,
  });
  const server = http.createServer(handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  try {
    const origin = `http://127.0.0.1:${port}`;
    const stockRes = await fetch(`${origin}/api/stock`).then((r) => r.json());
    assert.ok(stockRes.inventory.every((s) => s.quantity === 30));

    const png1x1 =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    const upload = await fetch(`${origin}/api/images`, {
      method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl: png1x1 }),
    });
    assert.equal(upload.status, 200);
    const { id: imageId } = await upload.json();
    assert.match(imageId, /^IMG-[A-F0-9]{20}$/);

    const imgRes = await fetch(`${origin}/api/images/${imageId}`);
    assert.equal(imgRes.status, 200);
    assert.equal(imgRes.headers.get('content-type'), 'image/png');

    const missingPhone = await fetch(`${origin}/api/orders`, {
      method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idempotency: randomBytes(16).toString('hex'),
        delivery: 'stand',
        customer: { name: 'Ana', phone: '' },
        items: [
          {
            key: 'custom-img',
            toteId: 'tu-frase',
            variant: 'Crudo natural',
            quantity: 1,
            customImageId: imageId,
            pins: [],
          },
        ],
      }),
    });
    assert.equal(missingPhone.status, 400);

    const standOrder = await fetch(`${origin}/api/orders`, {
      method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idempotency: randomBytes(16).toString('hex'),
        delivery: 'stand',
        customer: { name: 'Ana', phone: '0991234567' },
        items: [
          {
            key: 'custom-img',
            toteId: 'tu-frase',
            variant: 'Crudo natural',
            quantity: 1,
            customImageId: imageId,
            pins: [],
          },
        ],
      }),
    });
    assert.equal(standOrder.status, 200);
    const orderData = await standOrder.json();
    assert.match(orderData.message, new RegExp(imageId));
    assert.match(orderData.message, /0991234567/);

    const login = await fetch(`${origin}/api/login`, {
      method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    const cookie = login.headers.get('set-cookie').split(';')[0];
    const restock = await fetch(`${origin}/api/admin/restock`, {
      method: 'POST',
      headers: {
        Origin: origin,
        'Content-Type': 'application/json',
        Cookie: cookie,
      },
      body: JSON.stringify({ minimum: 35 }),
    });
    assert.equal(restock.status, 200);
    const updatedStock = await fetch(`${origin}/api/stock`).then((r) =>
      r.json(),
    );
    assert.ok(updatedStock.inventory.every((s) => s.quantity >= 35));
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await db.close();
  }
});
