import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  subtractOrderedItems,
  saveReceipt,
  readReceipt,
  forgetReceipt,
  type Receipt,
} from './checkout';
import { quote, type CartItem } from './cart';
const a: CartItem = {
  key: 'a',
  name: 'Tote',
  toteId: 'de-ley',
  variant: 'Negro',
  price: 12,
  quantity: 2,
  pins: [],
};
test('ordered units are removed while concurrent additions remain in the bag', () => {
  const current = [
    { ...a, quantity: 3 },
    { key: 'b', name: 'Llavero', price: 3, quantity: 1 },
  ];
  assert.deepEqual(
    subtractOrderedItems(current, [a]).map((i) => [i.key, i.quantity]),
    [
      ['a', 1],
      ['b', 1],
    ],
  );
  assert.equal(subtractOrderedItems([a], [a]).length, 0);
});
test('last receipt restores within the session and expires without changing the order', () => {
  const previous = globalThis.sessionStorage;
  const data = new Map<string, string>();
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => data.get(k) || null,
      setItem: (k: string, v: string) => data.set(k, v),
      removeItem: (k: string) => data.delete(k),
    },
  });
  try {
    const receipt: Receipt = {
      id: 'ARR-AABBCCDDEEFF',
      message: 'Pedido de prueba',
      items: [a],
      totals: quote([a]),
      expires: Date.now() + 10000,
    };
    saveReceipt(receipt);
    assert.equal(readReceipt()?.id, receipt.id);
    saveReceipt({ ...receipt, expires: Date.now() - 1 });
    assert.equal(readReceipt(), null);
    assert.equal(data.size, 0);
    saveReceipt(receipt);
    forgetReceipt();
    assert.equal(readReceipt(), null);
  } finally {
    if (previous)
      Object.defineProperty(globalThis, 'sessionStorage', {
        configurable: true,
        value: previous,
      });
    else delete (globalThis as any).sessionStorage;
  }
});
