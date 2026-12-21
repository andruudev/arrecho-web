import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  totals,
  validateCustomer,
  orderMessage,
  whatsappUrl,
  type CartItem,
} from './cart';
const items: CartItem[] = [
  {
    key: 't',
    name: 'Tote',
    price: 18,
    quantity: 2,
    toteId: 'test',
    pins: [
      { id: 'sol', name: 'Sol', price: 2, quantity: 3, position: 'Centro' },
    ],
  },
];
test('combo is applied per configured tote and shipping only once', () => {
  assert.deepEqual(totals(items, 'home'), {
    subtotal: 36,
    discount: 2,
    shipping: 3,
    total: 37,
  });
  assert.equal(totals([{ ...items[0], pins: [] }]).discount, 0);
  assert.equal(totals([], 'home').total, 0);
});
test('stand requires alias and WhatsApp; home also requires address and reference', () => {
  const customer = { name: 'Ana', phone: '', address: '', reference: '' };
  assert.ok(validateCustomer(customer, 'stand'));
  assert.equal(
    validateCustomer({ ...customer, phone: '0991234567' }, 'stand'),
    '',
  );
  assert.ok(validateCustomer({ ...customer, phone: '0991234567' }, 'home'));
  assert.equal(
    validateCustomer(
      {
        ...customer,
        phone: '0991234567',
        address: 'Quito',
        reference: 'Casa azul',
      },
      'home',
    ),
    '',
  );
});
test('order includes quantities, pin positions and encoded WhatsApp text', () => {
  const message = orderMessage(
    items,
    { name: 'Ana & José', phone: '', address: '', reference: '' },
    'stand',
    'ARR-1',
  );
  assert.match(message, /2 × Tote/);
  assert.match(message, /3 Sol \[Centro\]/);
  assert.match(message, /TOTAL:.*34/);
  assert.equal(new URL(whatsappUrl(message)).searchParams.get('text'), message);
});
test('cart persists, merges matching configurations and notifies islands', async () => {
  const { readCart, addItem, subscribe } = await import('./cart');
  const values = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => values.get(key) || null,
      setItem: (key: string, value: string) => values.set(key, value),
    },
  });
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: new EventTarget(),
  });
  let events = 0;
  const unsubscribe = subscribe(() => events++);
  assert.ok(addItem({ ...items[0], quantity: 1 }));
  assert.ok(addItem({ ...items[0], quantity: 1 }));
  assert.equal(readCart().length, 1);
  assert.equal(readCart()[0].quantity, 2);
  assert.equal(events, 2);
  unsubscribe();
  values.set('arrecho-cart-v1', 'broken json');
  assert.deepEqual(readCart(), []);
  delete (globalThis as any).localStorage;
  delete (globalThis as any).window;
});
test('WhatsApp consultation preserves personalized tote and pin phrases', () => {
  const items: CartItem[] = [
    {
      key: 'personal',
      name: 'Tote Tu propia frase',
      toteId: 'tu-frase',
      variant: 'Crudo natural',
      customText: 'Mi ñaño & yo',
      price: 14,
      quantity: 1,
      pins: [
        {
          id: 'tu-pin',
          name: 'Tu pin, tu frase',
          price: 2,
          quantity: 1,
          text: 'Full amor',
          position: 'Centro',
        },
      ],
    },
  ];
  const message = orderMessage(
    items,
    { name: 'Ana', phone: '', address: '', reference: '' },
    'stand',
    'TEST',
  );
  assert.match(message, /Frase de la tote: «Mi ñaño & yo»/);
  assert.match(message, /«Full amor»/);
});
