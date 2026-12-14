import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  itemFromDesign,
  designFromItem,
  startCartEdit,
  readCartEdit,
  replaceEditedItem,
  addSelectionToCart,
} from './shopping';
import {
  readCart,
  writeCart,
  addItem,
  updateCartQuantity,
  isCartItem,
} from './cart';
import type { Design } from './design';
const design: Design = {
  tote: 'tu-frase',
  variant: 'Crudo natural',
  customText: 'Mi ñaño',
  counts: { 'tu-pin': 2 },
  pinTexts: { 'tu-pin': 'De una' },
  points: { 'tu-pin:0': [23, 71], 'tu-pin:1': [142, 251] },
};

test('cart editing preserves exact pin positions, quantities and concurrent cart additions', async () => {
  const values = new Map<string, string>(),
    session = new Map<string, string>();
  const previous = ['localStorage', 'sessionStorage', 'window'].map(
      (k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)] as const,
    ),
    previousFetch = globalThis.fetch;
  const storage = (data: Map<string, string>) => ({
    getItem: (key: string) => data.get(key) || null,
    setItem: (key: string, value: string) => data.set(key, value),
    removeItem: (key: string) => data.delete(key),
  });
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: storage(values),
  });
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: storage(session),
  });
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: new EventTarget(),
  });
  try {
    const original = { ...itemFromDesign(design), quantity: 2 };
    writeCart([original]);
    const url = new URL(startCartEdit(original.key), 'http://localhost'),
      token = url.searchParams.get('edit'),
      edit = readCartEdit(token)!;
    assert.equal(edit.quantity, 2);
    assert.deepEqual(edit.design.points, design.points);
    assert.deepEqual(designFromItem(original), design);
    const legacy = { ...original, design: undefined };
    assert.equal(designFromItem(legacy)?.pinTexts?.['tu-pin'], 'De una');
    assert.ok(Math.abs(designFromItem(legacy)!.points['tu-pin:0'][0] - 23) < 2);
    const changed = itemFromDesign({ ...design, customText: 'Full corazón' }),
      extra = {
        key: 'llavero',
        name: 'Llavero circular',
        price: 3,
        quantity: 1,
      };
    addItem(extra);
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          inventory: [
            { sku: 'tu-frase:Crudo natural', quantity: 5 },
            { sku: 'tu-pin', quantity: 3 },
            { sku: 'llavero', quantity: 5 },
          ],
        }),
      );
    assert.equal((await addSelectionToCart([changed], edit)).ok, false);
    assert.equal(readCart().find((i) => i.toteId)?.customText, 'Mi ñaño');
    assert.equal(readCartEdit(token)?.quantity, 2);
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          inventory: [
            { sku: 'tu-frase:Crudo natural', quantity: 5 },
            { sku: 'tu-pin', quantity: 4 },
            { sku: 'llavero', quantity: 5 },
          ],
        }),
      );
    assert.equal((await addSelectionToCart([changed], edit)).ok, true);
    assert.equal(readCart().find((i) => i.toteId)?.quantity, 2);
    assert.equal(readCart().find((i) => i.toteId)?.customText, 'Full corazón');
    assert.equal(readCart().find((i) => i.key === 'llavero')?.quantity, 1);
    assert.equal(readCartEdit(token), null);
    assert.throws(
      () => replaceEditedItem([{ ...original, quantity: 3 }], edit, changed),
      /cambió/,
    );
    assert.throws(() => replaceEditedItem([], edit, changed), /cambió/);
    session.set(
      'arrecho-cart-edit:' + edit.token,
      JSON.stringify({ ...edit, expires: Date.now() - 1 }),
    );
    assert.equal(readCartEdit(edit.token), null);
    writeCart([{ ...extra, quantity: 50 }]);
    assert.equal(addItem(extra), false);
    assert.equal(updateCartQuantity(extra.key, 51), false);
    assert.equal(readCart()[0].quantity, 50);
    assert.equal(updateCartQuantity(extra.key, 0), true);
    assert.deepEqual(readCart(), []);
  } finally {
    globalThis.fetch = previousFetch;
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});
test('malformed stored cart rows are rejected before reaching checkout', () => {
  assert.equal(isCartItem(null), false);
  assert.equal(
    isCartItem({ key: 'x', name: 'X', price: 1, quantity: Infinity }),
    false,
  );
  assert.equal(
    isCartItem({ key: 'x', name: 'X', price: 1, quantity: 51 }),
    false,
  );
  assert.equal(
    isCartItem({ key: 'x', name: 'X', price: 1, quantity: 1, pins: [null] }),
    false,
  );
});
