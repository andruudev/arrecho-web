/**
 * In-memory Postgres-compatible adapter for automated tests and local demo runs
 * without touching Supabase production or relying on SQLite files.
 */
export function createMemoryDatabase() {
  const tables = {
    inventory: new Map(),
    orders: new Map(),
    sessions: new Map(),
    rate_limits: new Map(),
    custom_images: new Map(),
    app_meta: new Map(),
  };

  function cloneState() {
    return Object.fromEntries(
      Object.entries(tables).map(([k, map]) => [
        k,
        new Map([...map.entries()].map(([ek, ev]) => [ek, { ...ev }])),
      ]),
    );
  }

  function restoreState(snapshot) {
    for (const name of Object.keys(tables)) {
      tables[name].clear();
      for (const [k, v] of snapshot[name].entries()) tables[name].set(k, v);
    }
  }

  const queries = {
    async exec() {},
    async all(sql) {
      if (sql.startsWith('SELECT sku,quantity FROM inventory'))
        return [...tables.inventory.values()]
          .sort((a, b) => a.sku.localeCompare(b.sku))
          .map(({ sku, quantity }) => ({ sku, quantity }));
      if (sql.startsWith('SELECT * FROM inventory'))
        return [...tables.inventory.values()]
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((r) => ({ ...r }));
      if (sql.startsWith('SELECT * FROM orders'))
        return [...tables.orders.values()]
          .sort((a, b) => b.created.localeCompare(a.created))
          .slice(0, 500)
          .map((r) => ({ ...r }));
      throw Error('Unsupported memory query: ' + sql);
    },
    async get(sql, ...args) {
      if (sql.startsWith('SELECT value FROM app_meta WHERE key=')) {
        const row = tables.app_meta.get(args[0]);
        return row ? { value: row.value } : undefined;
      }
      if (sql.startsWith('SELECT mime,data FROM custom_images WHERE id=')) {
        const row = tables.custom_images.get(args[0]);
        return row ? { mime: row.mime, data: row.data } : undefined;
      }
      if (sql.startsWith('SELECT token FROM sessions')) {
        const [token, now] = args;
        const row = tables.sessions.get(token);
        return row && row.expires > now ? { token: row.token } : undefined;
      }
      if (sql.startsWith('INSERT INTO rate_limits')) {
        const [key, expires] = args;
        const existing = tables.rate_limits.get(key);
        if (existing) {
          existing.count += 1;
          return { count: existing.count };
        }
        tables.rate_limits.set(key, { key, count: 1, expires });
        return { count: 1 };
      }
      if (sql.startsWith('SELECT * FROM orders WHERE idempotency=')) {
        const [idempotency] = args;
        const found = [...tables.orders.values()].find(
          (o) => o.idempotency === idempotency,
        );
        return found ? { ...found } : undefined;
      }
      if (sql.startsWith('SELECT name FROM inventory WHERE sku=')) {
        const row = tables.inventory.get(args[0]);
        return row ? { name: row.name } : undefined;
      }
      if (sql.startsWith('SELECT * FROM orders WHERE id=')) {
        const row = tables.orders.get(args[0]);
        return row ? { ...row } : undefined;
      }
      throw Error('Unsupported memory get: ' + sql);
    },
    async run(sql, ...args) {
      if (sql.startsWith('INSERT INTO app_meta')) {
        const [key, value] = args;
        if (!tables.app_meta.has(key)) {
          tables.app_meta.set(key, { key, value });
          return { changes: 1 };
        }
        return { changes: 0 };
      }
      if (sql.startsWith('INSERT INTO custom_images')) {
        const [id, created, mime, data] = args;
        tables.custom_images.set(id, { id, created, mime, data });
        return { changes: 1 };
      }
      if (sql.startsWith('INSERT INTO inventory')) {
        const [sku, name, qty] = args;
        if (tables.inventory.has(sku)) return { changes: 0 };
        tables.inventory.set(sku, {
          sku,
          name,
          quantity: typeof qty === 'number' ? qty : 0,
        });
        return { changes: 1 };
      }
      if (sql.startsWith('UPDATE inventory SET quantity=? WHERE quantity=0')) {
        const [qty] = args;
        let changes = 0;
        for (const row of tables.inventory.values()) {
          if (row.quantity === 0) {
            row.quantity = qty;
            changes++;
          }
        }
        return { changes };
      }
      if (
        sql.startsWith('UPDATE inventory SET quantity=GREATEST(quantity,?)')
      ) {
        const [min] = args;
        let changes = 0;
        for (const row of tables.inventory.values()) {
          if (row.quantity < min) {
            row.quantity = min;
            changes++;
          }
        }
        return { changes };
      }
      if (sql.startsWith('UPDATE inventory SET quantity=MAX(quantity,50)')) {
        const [sku] = args;
        const row = tables.inventory.get(sku);
        if (!row) return { changes: 0 };
        row.quantity = Math.max(row.quantity, 50);
        return { changes: 1 };
      }
      if (sql.startsWith('DELETE FROM sessions WHERE expires<')) {
        const [now] = args;
        let changes = 0;
        for (const [k, v] of tables.sessions.entries()) {
          if (v.expires < now) {
            tables.sessions.delete(k);
            changes++;
          }
        }
        return { changes };
      }
      if (sql.startsWith('INSERT INTO sessions')) {
        const [token, expires] = args;
        tables.sessions.set(token, { token, expires });
        return { changes: 1 };
      }
      if (sql.startsWith('DELETE FROM sessions WHERE token=')) {
        return { changes: tables.sessions.delete(args[0]) ? 1 : 0 };
      }
      if (sql.startsWith('DELETE FROM rate_limits WHERE expires<')) {
        const [now] = args;
        let changes = 0;
        for (const [k, v] of tables.rate_limits.entries()) {
          if (v.expires < now) {
            tables.rate_limits.delete(k);
            changes++;
          }
        }
        return { changes };
      }
      if (sql.startsWith('UPDATE inventory SET quantity=quantity-?')) {
        const [n, sku, min] = args;
        const row = tables.inventory.get(sku);
        if (!row || row.quantity < min) return { changes: 0 };
        row.quantity -= n;
        return { changes: 1 };
      }
      if (sql.startsWith('UPDATE inventory SET quantity=quantity+?')) {
        const [n, sku] = args;
        const row = tables.inventory.get(sku);
        if (!row) return { changes: 0 };
        row.quantity += n;
        return { changes: 1 };
      }
      if (sql.startsWith('UPDATE inventory SET quantity=? WHERE sku=?')) {
        const [quantity, sku, expected] = args;
        const row = tables.inventory.get(sku);
        if (!row || row.quantity !== expected) return { changes: 0 };
        row.quantity = quantity;
        return { changes: 1 };
      }
      if (sql.startsWith('INSERT INTO orders')) {
        const [id, idempotency, created, status, paid, data] = args;
        tables.orders.set(id, { id, idempotency, created, status, paid, data });
        return { changes: 1 };
      }
      if (sql.startsWith('UPDATE orders SET status=?')) {
        const [status, id] = args;
        const row = tables.orders.get(id);
        if (!row) return { changes: 0 };
        row.status = status;
        return { changes: 1 };
      }
      if (sql.startsWith('UPDATE orders SET paid=?')) {
        const [paid, id] = args;
        const row = tables.orders.get(id);
        if (!row) return { changes: 0 };
        row.paid = paid;
        return { changes: 1 };
      }
      throw Error('Unsupported memory run: ' + sql);
    },
  };

  let queue = Promise.resolve();
  const enqueue = (fn) => {
    const result = queue.then(fn);
    queue = result.catch(() => {});
    return result;
  };

  return {
    dialect: 'postgres',
    all: (...a) => enqueue(() => queries.all(...a)),
    get: (...a) => enqueue(() => queries.get(...a)),
    run: (...a) => enqueue(() => queries.run(...a)),
    exec: (sql) => enqueue(() => queries.exec(sql)),
    transaction: (fn) =>
      enqueue(async () => {
        const snapshot = cloneState();
        try {
          return await fn(queries);
        } catch (e) {
          restoreState(snapshot);
          throw e;
        }
      }),
    async close() {},
  };
}
