import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  checkAvailability,
  inventoryRequirements,
  parseStock,
  productAvailability,
} from './inventory';
import type { CartItem } from './cart';
const a: CartItem = {
  key: 'a',
  toteId: 'de-ley',
  name: 'Tote De ley',
  variant: 'Negro',
  price: 18,
  quantity: 2,
  pins: [{ id: 'sol', name: 'Sol', quantity: 3, price: 2, position: 'Centro' }],
};
test('availability combines shared pin stock and quantities across different designs', () => {
  const b = {
    ...a,
    key: 'b',
    toteId: 'chulla-vida',
    name: 'Tote Chulla vida',
    quantity: 1,
  };
  const rows = [
    { sku: 'de-ley:Negro', quantity: 2 },
    { sku: 'chulla-vida:Negro', quantity: 1 },
    { sku: 'sol', quantity: 8 },
  ];
  assert.equal(inventoryRequirements([a, b]).sol.quantity, 9);
  assert.deepEqual(checkAvailability([a, b], rows).shortages, [
    { sku: 'sol', name: 'Sol', requested: 9, available: 8 },
  ]);
});
test('missing SKU is unconfirmed, zero is sold out, and fabrics remain distinct', () => {
  const result = checkAvailability(
    [a],
    [
      { sku: 'de-ley:Crudo natural', quantity: 10 },
      { sku: 'sol', quantity: 0 },
    ],
  );
  assert.deepEqual(result.unconfirmed, ['Tote De ley · Negro']);
  assert.equal(result.shortages[0].available, 0);
  assert.equal(productAvailability(null, 'de-ley', true), null);
  assert.equal(productAvailability([], 'de-ley', true), null);
  assert.equal(
    productAvailability(
      [
        { sku: 'de-ley:Negro', quantity: 3 },
        { sku: 'de-ley:Crudo natural', quantity: 2 },
      ],
      'de-ley',
      true,
    ),
    5,
  );
});
test('stock responses reject invalid quantities rather than presenting them as available', () => {
  assert.deepEqual(parseStock({ inventory: [] }), []);
  assert.throws(() =>
    parseStock({ inventory: [{ sku: 'sol', quantity: -1 }] }),
  );
  assert.throws(() =>
    parseStock({ inventory: [{ sku: 'sol', quantity: '2' }] }),
  );
  assert.throws(() => parseStock({ error: 'offline' }));
});
