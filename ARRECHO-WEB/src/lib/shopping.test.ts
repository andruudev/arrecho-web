import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  itemFromDesign,
  repriceItem,
  saveLastMix,
  readLastMix,
  forgetLastMix,
  mergeSelection,
  addSelectionToCart,
} from './shopping';
import { quote, readCart, writeCart } from './cart';
import type { Design } from './design';
const design: Design = {
  tote: 'tu-frase',
  variant: 'Crudo natural',
  customText: 'Mi ñaño & yo',
  counts: { 'tu-pin': 3 },
  pinTexts: { 'tu-pin': 'De una' },
  points: { 'tu-pin:0': [232, 262] },
};

test('saved designs retain custom phrases, positions and current combo pricing', () => {
  const item = itemFromDesign(design);
  assert.equal(item.customText, design.customText);
  assert.equal(item.pins?.[0].text, 'De una');
  assert.match(item.pins![0].position, /#1: 100% horizontal, 100% vertical/);
  assert.equal(item.price, 18);
  assert.equal(quote([item]).total, 17);
  assert.deepEqual(repriceItem(item), item);
  assert.throws(() => itemFromDesign({ ...design, customText: '' }));
});
test('saved personalized art retains its editable placement', () => {
  const item = itemFromDesign({
    ...design,
    customArt: { x: 90, y: 155, scale: 1.2, rotation: 8 },
  });
  assert.deepEqual(item.design?.customArt, {
    x: 90,
    y: 155,
    scale: 1.2,
    rotation: 8,
  });
  assert.deepEqual(repriceItem(item).design?.customArt, item.design?.customArt);
});
test('reordering ignores historical prices and rejects removed products or excessive quantities', () => {
  const item = itemFromDesign(design);
  assert.equal(
    repriceItem({
      ...item,
      price: 0.01,
      pins: item.pins?.map((p) => ({ ...p, price: 0.01 })),
    }).price,
    18,
  );
  assert.throws(() =>
    repriceItem({ ...item, pins: [{ ...item.pins![0], id: 'retired' }] }),
  );
  assert.throws(() => repriceItem({ ...item, quantity: 51 }));
  assert.throws(() =>
    mergeSelection([{ ...item, quantity: 49 }], [{ ...item, quantity: 2 }]),
  );
});
test('repeat storage contains only products; failed stock checks leave the bag intact', async () => {
  const data = new Map<string, string>(),
    descriptors = ['localStorage', 'window'].map(
      (key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const,
    ),
    previousFetch = globalThis.fetch;
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => data.get(k) || null,
      setItem: (k: string, v: string) => data.set(k, v),
      removeItem: (k: string) => data.delete(k),
    },
  });
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: new EventTarget(),
  });
  try {
    const item = itemFromDesign(design);
    saveLastMix([
      {
        ...item,
        customer: { name: 'PRIVATE' },
        phone: 'PRIVATE',
        message: 'PRIVATE',
        price: 0.01,
      } as any,
    ]);
    const raw = data.get('arrecho-last-mix-v1')!;
    assert.doesNotMatch(raw, /PRIVATE|customer|phone|message/);
    assert.equal(readLastMix()[0].price, 18);
    const llavero = { key: 'llavero', name: 'Llavero', price: 3, quantity: 1 };
    writeCart([llavero]);
    let stock = 0;
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          inventory: [
            { sku: 'tu-frase:Crudo natural', quantity: 2 },
            { sku: 'tu-pin', quantity: stock },
            { sku: 'llavero', quantity: 5 },
          ],
        }),
      );
    assert.equal((await addSelectionToCart([item, llavero])).ok, false);
    assert.deepEqual(readCart(), [llavero]);
    stock = 3;
    assert.equal((await addSelectionToCart([item, llavero])).ok, true);
    assert.equal(readCart().length, 2);
    assert.equal(readCart().find((i) => i.key === 'llavero')?.quantity, 2);
    assert.equal((await addSelectionToCart([item])).ok, false);
    assert.equal(readCart().find((i) => i.toteId)?.quantity, 1);
    forgetLastMix();
    assert.deepEqual(readLastMix(), []);
  } finally {
    globalThis.fetch = previousFetch;
    for (const [key, descriptor] of descriptors) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete (globalThis as any)[key];
    }
  }
});
