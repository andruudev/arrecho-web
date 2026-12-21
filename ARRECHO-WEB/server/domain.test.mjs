import { test } from 'node:test';
import assert from 'node:assert/strict';
import catalog from './catalog.json' with { type: 'json' };
import { hydrateItems, requirements, calculate } from './domain.mjs';
const raw = [
  {
    key: 'test',
    toteId: 'de-ley',
    variant: 'Crudo natural',
    quantity: 2,
    price: 0,
    pins: [{ id: 'sol', quantity: 3, position: 'Centro', price: 0 }],
  },
];
test('server recalculates prices and aggregates inventory for each configured tote', () => {
  const items = hydrateItems(raw, catalog);
  assert.equal(items[0].price, 18);
  assert.deepEqual(requirements(items), {
    'de-ley:Crudo natural': 2,
    sol: 6,
  });
  assert.deepEqual(calculate(items, 'home', catalog.config), {
    subtotal: 36,
    discount: 2,
    shipping: 3,
    total: 37,
  });
});
test('rejects unknown products, discontinued fabrics, duplicate pin rows and invalid quantities', () => {
  assert.throws(() => hydrateItems([null], catalog), /Producto inválido/);
  assert.throws(
    () => hydrateItems([{ ...raw[0], variant: 'Negro' }], catalog),
    /Tote o tela inválida/,
  );
  assert.throws(
    () => hydrateItems([{ ...raw[0], pins: [null] }], catalog),
    /Pin inválido/,
  );
  assert.throws(() => hydrateItems([{ key: 'unknown', quantity: 1 }], catalog));
  assert.throws(() => hydrateItems([{ ...raw[0], quantity: -1 }], catalog));
  assert.throws(() =>
    hydrateItems(
      [{ ...raw[0], pins: [...raw[0].pins, ...raw[0].pins] }],
      catalog,
    ),
  );
});
test('custom phrases are validated, normalized and priced from trusted catalog data', () => {
  const raw = [
    {
      key: 'custom',
      toteId: 'tu-frase',
      variant: 'Crudo natural',
      quantity: 1,
      customText: '  Mi\n ñaño & yo ',
      price: 0,
      pins: [
        {
          id: 'tu-pin',
          quantity: 3,
          position: 'Centro',
          text: '  Full amor  ',
          price: 0,
        },
      ],
    },
  ];
  const items = hydrateItems(raw, catalog);
  assert.equal(items[0].customText, 'Mi ñaño & yo');
  assert.equal(items[0].pins[0].text, 'Full amor');
  assert.equal(items[0].price, 18);
  assert.equal(calculate(items, 'stand', catalog.config).total, 17);
  assert.deepEqual(requirements(items), {
    'tu-frase:Crudo natural': 1,
    'tu-pin': 3,
  });
  const imageOnly = hydrateItems(
    [
      {
        key: 'img-only',
        toteId: 'tu-frase',
        variant: 'Crudo natural',
        quantity: 1,
        customImageId: 'IMG-00112233445566778899',
        pins: [],
      },
    ],
    catalog,
  );
  assert.equal(imageOnly[0].customImageId, 'IMG-00112233445566778899');
  assert.equal(imageOnly[0].customText, undefined);
  assert.throws(() => hydrateItems([{ ...raw[0], customText: ' ' }], catalog));
  assert.throws(() =>
    hydrateItems([{ ...raw[0], customText: 'a'.repeat(49) }], catalog),
  );
  assert.throws(() =>
    hydrateItems(
      [{ ...raw[0], pins: [{ ...raw[0].pins[0], text: 'a'.repeat(15) }] }],
      catalog,
    ),
  );
});
