import type { CartItem } from './cart';
export type StockRow = { sku: string; quantity: number };
export type StockIssue = {
  sku: string;
  name: string;
  requested: number;
  available: number;
};
export function inventoryRequirements(items: CartItem[]) {
  const requirements: Record<string, { name: string; quantity: number }> = {};
  const add = (sku: string, name: string, n: number) => {
    const previous = requirements[sku];
    requirements[sku] = { name, quantity: (previous?.quantity || 0) + n };
  };
  for (const item of items) {
    if (item.toteId) {
      add(
        `${item.toteId}:${item.variant}`,
        `${item.name} · ${item.variant}`,
        item.quantity,
      );
      for (const p of item.pins || [])
        add(p.id, p.name, p.quantity * item.quantity);
    } else add(item.key, item.name, item.quantity);
  }
  return requirements;
}
export function checkAvailability(items: CartItem[], rows: StockRow[]) {
  const stock = new Map(rows.map((row) => [row.sku, row.quantity]));
  const shortages: StockIssue[] = [],
    unconfirmed: string[] = [];
  for (const [sku, need] of Object.entries(inventoryRequirements(items))) {
    const available = stock.get(sku);
    if (available === undefined) unconfirmed.push(need.name);
    else if (need.quantity > available)
      shortages.push({
        sku,
        name: need.name,
        requested: need.quantity,
        available,
      });
  }
  return { shortages, unconfirmed };
}
export function productAvailability(
  rows: StockRow[] | null,
  id: string,
  tote = false,
) {
  if (!rows) return null;
  const selected = rows.filter((row) =>
    tote ? row.sku.startsWith(id + ':') : row.sku === id,
  );
  return selected.length
    ? selected.reduce((n, row) => n + row.quantity, 0)
    : null;
}
export function parseStock(value: unknown): StockRow[] {
  const rows = (value as { inventory?: unknown })?.inventory;
  if (
    !Array.isArray(rows) ||
    !rows.every(
      (row) =>
        row &&
        typeof row.sku === 'string' &&
        Number.isSafeInteger(row.quantity) &&
        row.quantity >= 0,
    )
  )
    throw Error('No pudimos comprobar la disponibilidad.');
  return rows;
}
