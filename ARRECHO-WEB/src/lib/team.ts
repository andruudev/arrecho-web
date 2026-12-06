import type { CartItem, Customer } from './cart';
import { orderTransitions } from '../data/order-status.mjs';
export const transitions: Record<string, string[]> = orderTransitions;
export type Order = {
  id: string;
  created: string;
  status: string;
  paid: boolean;
  customer: Customer;
  delivery: string;
  items: CartItem[];
  totals: {
    total: number;
    subtotal?: number;
    discount?: number;
    shipping?: number;
  };
};
export type Stock = { sku: string; name: string; quantity: number };
export const foldText = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
export function filterInventory(stock: Stock[], query: string, state: string) {
  const term = foldText(query);
  return stock.filter(
    (s) =>
      foldText(`${s.name} ${s.sku}`).includes(term) &&
      (state === 'all' ||
        (state === 'empty'
          ? s.quantity === 0
          : state === 'low'
            ? s.quantity > 0 && s.quantity <= 3
            : s.quantity > 0)),
  );
}
export function filterOrders(
  orders: Order[],
  query: string,
  status: string,
  payment: string,
) {
  const term = foldText(query);
  return orders.filter(
    (o) =>
      (status === 'todos' || o.status === status) &&
      (payment === 'all' || o.paid === (payment === 'paid')) &&
      foldText(`${o.id} ${o.customer.name}`).includes(term),
  );
}
export function csvCell(value: unknown) {
  let text = String(value ?? '');
  if (/^[\s]*[=+@-]/.test(text) || /^[\t\r\n]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}
/** Operational report: deliberately excludes customer names, contact details and phrases. */
export function ordersCsv(orders: Order[]) {
  const rows: unknown[][] = [
    [
      'Pedido',
      'Fecha UTC',
      'Estado',
      'Pago manual',
      'Entrega',
      'Unidades',
      'Subtotal USD',
      'Descuento USD',
      'Envio USD',
      'Total USD',
    ],
    ...orders.map((o) => [
      o.id,
      o.created,
      o.status,
      o.paid ? 'Si' : 'No',
      o.delivery,
      o.items.reduce((n, i) => n + i.quantity, 0),
      o.totals.subtotal ?? '',
      o.totals.discount ?? '',
      o.totals.shipping ?? '',
      o.totals.total,
    ]),
  ];
  return '\uFEFF' + rows.map((row) => row.map(csvCell).join(';')).join('\r\n');
}
export function downloadOrdersCsv(orders: Order[]) {
  const url = URL.createObjectURL(
    new Blob([ordersCsv(orders)], { type: 'text/csv;charset=utf-8' }),
  );
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `arrecho-pedidos-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
