import { isCartItem, type CartItem, type quote } from './cart';
export type Receipt = {
  id: string;
  message: string;
  items: CartItem[];
  totals: ReturnType<typeof quote>;
  expires: number;
};
const RECEIPT_KEY = 'arrecho-last-receipt-v1';
export function readReceipt(): Receipt | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(RECEIPT_KEY) || 'null');
    if (
      value &&
      typeof value.expires === 'number' &&
      value.expires < Date.now()
    ) {
      forgetReceipt();
      return null;
    }
    if (
      !value ||
      typeof value.id !== 'string' ||
      !/^ARR-[A-F0-9]{12}$/.test(value.id) ||
      typeof value.message !== 'string' ||
      value.message.length > 100000 ||
      !Array.isArray(value.items) ||
      !value.items.every(isCartItem) ||
      !value.totals ||
      !['subtotal', 'discount', 'shipping', 'total'].every(
        (key) => Number.isFinite(value.totals[key]) && value.totals[key] >= 0,
      ) ||
      !Number.isFinite(value.expires) ||
      value.expires < Date.now()
    )
      return null;
    return value;
  } catch {
    return null;
  }
}
export function saveReceipt(receipt: Receipt) {
  try {
    sessionStorage.setItem(RECEIPT_KEY, JSON.stringify(receipt));
  } catch {}
}
export function forgetReceipt() {
  try {
    sessionStorage.removeItem(RECEIPT_KEY);
  } catch {}
}
export function subtractOrderedItems(current: CartItem[], ordered: CartItem[]) {
  const quantities = new Map<string, number>();
  for (const item of ordered)
    quantities.set(item.key, (quantities.get(item.key) || 0) + item.quantity);
  return current
    .map((item) => ({
      ...item,
      quantity: Math.max(0, item.quantity - (quantities.get(item.key) || 0)),
    }))
    .filter((item) => item.quantity > 0);
}
