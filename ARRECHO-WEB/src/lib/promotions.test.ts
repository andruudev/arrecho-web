import { test } from 'node:test';
import assert from 'node:assert/strict';
import { quoteOrder, promotionConfig } from '../data/promotions.mjs';
const config = {
  shipping: 3,
  comboPins: 3,
  comboDiscount: 1,
  promotions: promotionConfig,
};
const items = [
  { toteId: 'de-ley', price: 18, quantity: 2, pins: [{ quantity: 3 }] },
];
test('coupon uses merchandise after combo, excludes shipping and rounds cents', () => {
  const result = quoteOrder(items, 'home', config, ' deuna10 ');
  assert.equal(result.subtotal, 36);
  assert.equal(result.comboDiscount, 2);
  assert.equal(result.promotionDiscount, 3.4);
  assert.equal(result.shipping, 3);
  assert.equal(result.total, 33.6);
  assert.equal(result.couponCode, 'DEUNA10');
});
test('coupon minimum, maximum and invalid values are explicit', () => {
  assert.equal(
    quoteOrder([{ price: 19.99, quantity: 1 }], 'stand', config, 'DEUNA10')
      .couponStatus,
    'minimum',
  );
  assert.equal(
    quoteOrder([{ price: 20, quantity: 1 }], 'stand', config, 'DEUNA10')
      .promotionDiscount,
    2,
  );
  assert.equal(
    quoteOrder([{ price: 100, quantity: 1 }], 'stand', config, 'DEUNA10')
      .promotionDiscount,
    5,
  );
  assert.equal(
    quoteOrder(items, 'stand', config, 'INVENTADO').promotionDiscount,
    0,
  );
  assert.equal(
    quoteOrder(items, 'stand', config, 'INVENTADO').couponStatus,
    'invalid',
  );
  assert.equal(quoteOrder([], 'home', config).total, 0);
  assert.equal(
    quoteOrder([{ price: 20.05, quantity: 1 }], 'stand', config, 'DEUNA10')
      .total,
    18.04,
  );
});
test('duo and code never stack; the best additional discount wins', () => {
  const both = {
    ...config,
    promotions: {
      ...promotionConfig,
      duo: { enabled: true, totesPerGroup: 2, discount: 2 },
    },
  };
  const automatic = quoteOrder(items, 'stand', both);
  assert.equal(automatic.comboDiscount, 2);
  assert.equal(automatic.promotionDiscount, 2);
  assert.equal(automatic.total, 32);
  const coupon = quoteOrder(items, 'stand', both, 'DEUNA10');
  assert.equal(coupon.promotionDiscount, 3.4);
  assert.equal(coupon.total, 30.6);
  const large = {
    ...both,
    promotions: {
      ...both.promotions,
      duo: { enabled: true, totesPerGroup: 2, discount: 5 },
    },
  };
  const better = quoteOrder(items, 'stand', large, 'DEUNA10');
  assert.equal(better.couponStatus, 'better');
  assert.equal(better.promotionDiscount, 5);
  assert.equal(better.total, 29);
});
