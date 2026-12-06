import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadStock, getStock } from './stock-store';
test('stock requests share a flight, refresh after changes and recover from connection failure', async () => {
  const previous = globalThis.fetch;
  let requests = 0,
    fail = false,
    quantity = 2;
  globalThis.fetch = async () => {
    requests++;
    await Promise.resolve();
    if (fail) throw Error('offline');
    return new Response(
      JSON.stringify({ inventory: [{ sku: 'sol', quantity }] }),
      { headers: { 'Content-Type': 'application/json' } },
    );
  };
  try {
    const [first, second] = await Promise.all([
      loadStock(true),
      loadStock(true),
    ]);
    assert.equal(requests, 1);
    assert.equal(first, second);
    assert.equal(first.rows?.[0].quantity, 2);
    await loadStock();
    assert.equal(requests, 1);
    quantity = 0;
    assert.equal((await loadStock(true)).rows?.[0].quantity, 0);
    fail = true;
    assert.equal((await loadStock(true)).status, 'error');
    assert.equal(getStock().rows, null);
    fail = false;
    assert.equal((await loadStock(true)).status, 'ready');
  } finally {
    globalThis.fetch = previous;
  }
});
