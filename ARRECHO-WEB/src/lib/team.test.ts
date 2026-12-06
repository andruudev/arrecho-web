import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  filterInventory,
  filterOrders,
  ordersCsv,
  csvCell,
  type Order,
} from './team';
const order: Order = {
  id: 'ARR-TEST',
  created: '2026-12-06T12:00:00Z',
  status: 'nuevo',
  paid: false,
  customer: {
    name: 'María PRIVADO',
    phone: '0991234567',
    address: 'DIRECCION PRIVADA',
    reference: 'REFERENCIA',
  },
  delivery: 'home',
  items: [{ key: 'llavero', name: 'Llavero', quantity: 2, price: 3 }],
  totals: { subtotal: 6, discount: 0, shipping: 3, total: 9 },
};
test('team filters combine payment, status and accent-insensitive search', () => {
  const data = [
    order,
    { ...order, id: 'ARR-OTHER', status: 'entregado', paid: true },
  ];
  assert.equal(filterOrders(data, 'MARIA', 'nuevo', 'unpaid').length, 1);
  assert.equal(filterOrders(data, 'maria', 'nuevo', 'paid').length, 0);
  const stock = [
    { sku: 'a', name: 'Tote Ñaño', quantity: 0 },
    { sku: 'b', name: 'Tote Negro', quantity: 3 },
    { sku: 'c', name: 'Pin', quantity: 4 },
  ];
  assert.equal(filterInventory(stock, 'nano', 'empty').length, 1);
  assert.equal(filterInventory(stock, 'tote', 'low')[0].quantity, 3);
  assert.equal(filterInventory(stock, '', 'available').length, 2);
});
test('operational CSV quotes formulas, handles delimiters and excludes customer data', () => {
  const csv = ordersCsv([order]);
  assert.match(csv, /"9"/);
  assert.doesNotMatch(csv, /PRIVADO|PRIVADA|0991234567|REFERENCIA/);
  assert.equal(csvCell('=HYPERLINK("x")'), '"\'=HYPERLINK(""x"")"');
  assert.equal(csvCell('a;b'), '"a;b"');
  assert.match(csvCell('\t=2+2'), /^"'/);
});
