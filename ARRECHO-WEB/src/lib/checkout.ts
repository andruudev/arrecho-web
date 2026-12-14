import { isCartItem, type CartItem, type quote } from './cart';

export type Receipt = {
  id: string;
  message: string;
  items: CartItem[];
  totals: ReturnType<typeof quote>;
  expires: number;
};

export type OrderRecord = {
  id: string;
  createdAt: number;
  delivery: string;
  items: CartItem[];
  totals: ReturnType<typeof quote>;
  message: string;
};

const RECEIPT_KEY = 'arrecho-last-receipt-v1';
const HISTORY_KEY = 'arrecho-order-history-v1';

function isValidReceiptShape(value: unknown): value is Receipt {
  const v = value as Receipt;
  return (
    !!v &&
    typeof v.id === 'string' &&
    /^ARR-[A-F0-9]{12}$/.test(v.id) &&
    typeof v.message === 'string' &&
    v.message.length <= 100000 &&
    Array.isArray(v.items) &&
    v.items.every(isCartItem) &&
    !!v.totals &&
    ['subtotal', 'discount', 'shipping', 'total'].every(
      (key) =>
        Number.isFinite((v.totals as Record<string, unknown>)[key]) &&
        Number((v.totals as Record<string, unknown>)[key]) >= 0,
    )
  );
}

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
      !isValidReceiptShape(value) ||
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

export function readOrderHistory(): OrderRecord[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw || raw.length > 350000) return [];
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data
      .filter((entry): entry is OrderRecord => {
        if (!isValidReceiptShape(entry)) return false;
        const record = entry as unknown as Record<string, unknown>;
        return (
          typeof record.createdAt === 'number' &&
          Number.isFinite(record.createdAt) &&
          (record.delivery === 'stand' || record.delivery === 'home')
        );
      })
      .slice(0, 10);
  } catch {
    return [];
  }
}

export function saveOrderToHistory(record: OrderRecord): OrderRecord[] {
  const next = [
    record,
    ...readOrderHistory().filter((r) => r.id !== record.id),
  ].slice(0, 10);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function clearOrderHistory() {
  try {
    localStorage.removeItem(HISTORY_KEY);
    return true;
  } catch {
    return false;
  }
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
