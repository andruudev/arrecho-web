import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  subtractOrderedItems,
  saveReceipt,
  readReceipt,
  forgetReceipt,
  saveOrderToHistory,
  readOrderHistory,
  clearOrderHistory,
  type Receipt,
} from './checkout';
import { quote, type CartItem } from './cart';
const a: CartItem = {
  key: 'a',
  name: 'Tote',
  toteId: 'de-ley',
  variant: 'Crudo natural',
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
test('order history persists in localStorage across multiple orders and clears on request', () => {
  const previous = globalThis.localStorage;
  const data = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => data.get(k) || null,
      setItem: (k: string, v: string) => data.set(k, v),
      removeItem: (k: string) => data.delete(k),
    },
  });
  try {
    assert.deepEqual(readOrderHistory(), []);
    saveOrderToHistory({
      id: 'ARR-111111111111',
      createdAt: Date.now() - 1000,
      delivery: 'stand',
      items: [a],
      totals: quote([a]),
      message: 'Pedido 1',
    });
    saveOrderToHistory({
      id: 'ARR-222222222222',
      createdAt: Date.now(),
      delivery: 'home',
      items: [a],
      totals: quote([a], 'home'),
      message: 'Pedido 2',
    });
    const list = readOrderHistory();
    assert.equal(list.length, 2);
    assert.equal(list[0].id, 'ARR-222222222222');
    assert.equal(list[1].id, 'ARR-111111111111');
    assert.equal(clearOrderHistory(), true);
    assert.deepEqual(readOrderHistory(), []);
  } finally {
    if (previous)
      Object.defineProperty(globalThis, 'localStorage', {
        configurable: true,
        value: previous,
      });
    else delete (globalThis as any).localStorage;
  }
});
