import { quoteOrder } from '../data/promotions.mjs';
import { storeConfig } from '../data/store';
import type { Design } from './design';
import { formatMoney, formatOrderMessage } from '../data/order-message.mjs';
export type CartItem = {
  key: string;
  name: string;
  price: number;
  quantity: number;
  toteId?: string;
  variant?: string;
  customText?: string;
  customImageId?: string;
  design?: Design;
  pins?: {
    id: string;
    name: string;
    quantity: number;
    price: number;
    position: string;
    text?: string;
  }[];
};
const KEY = 'arrecho-cart-v1';
const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const validPrice = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;
const validQuantity = (value: unknown, max: number) =>
  typeof value === 'number' &&
  Number.isInteger(value) &&
  value >= 1 &&
  value <= max;
export function isCartItem(i: unknown): i is CartItem {
  if (!isRecord(i)) return false;
  return (
    typeof i.key === 'string' &&
    i.key.length > 0 &&
    i.key.length <= 10000 &&
    typeof i.name === 'string' &&
    i.name.length <= 200 &&
    validPrice(i.price) &&
    validQuantity(i.quantity, 50) &&
    (i.toteId === undefined || typeof i.toteId === 'string') &&
    (i.variant === undefined || typeof i.variant === 'string') &&
    (i.customText === undefined ||
      (typeof i.customText === 'string' && i.customText.length <= 48)) &&
    (i.customImageId === undefined ||
      (typeof i.customImageId === 'string' &&
        /^IMG-[A-F0-9]{16,24}$/.test(i.customImageId))) &&
    (i.pins === undefined ||
      (Array.isArray(i.pins) &&
        i.pins.length <= 12 &&
        i.pins.every(
          (p) =>
            isRecord(p) &&
            typeof p.id === 'string' &&
            typeof p.name === 'string' &&
            typeof p.position === 'string' &&
            p.position.length <= 500 &&
            validQuantity(p.quantity, 5) &&
            validPrice(p.price) &&
            (p.text === undefined ||
              (typeof p.text === 'string' && p.text.length <= 14)),
        )))
  );
}
export function readCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(KEY) || '[]';
    if (raw.length > 250000) return [];
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data.filter(isCartItem).slice(0, 50) : [];
  } catch {
    return [];
  }
}
export function writeCart(items: CartItem[]) {
  try {
    if (
      items.length > 50 ||
      !items.every((i) => isCartItem(i) && i.quantity <= 50)
    )
      return false;
    localStorage.setItem(KEY, JSON.stringify(items));
    window.dispatchEvent(new CustomEvent('arrecho:cart'));
    return true;
  } catch {
    return false;
  }
}
export function addItem(item: CartItem) {
  if (!isCartItem(item) || item.quantity > 50) return false;
  const items = readCart();
  const old = items.find((i) => i.key === item.key);
  if (old) {
    if (old.quantity + item.quantity > 50) return false;
    old.quantity += item.quantity;
  } else items.push(item);
  return writeCart(items);
}
export function updateCartQuantity(key: string, quantity: number) {
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > 50)
    return false;
  const current = readCart();
  if (!current.some((i) => i.key === key)) return false;
  return writeCart(
    current
      .map((i) => (i.key === key ? { ...i, quantity } : i))
      .filter((i) => i.quantity > 0),
  );
}
export function subscribe(fn: () => void) {
  window.addEventListener('arrecho:cart', fn);
  window.addEventListener('storage', fn);
  return () => {
    window.removeEventListener('arrecho:cart', fn);
    window.removeEventListener('storage', fn);
  };
}
export const money = formatMoney;
export function quote(items: CartItem[], delivery = 'stand', coupon = '') {
  return quoteOrder(items, delivery, storeConfig, coupon);
}
export function totals(items: CartItem[], delivery = 'stand', coupon = '') {
  const { subtotal, discount, shipping, total } = quote(
    items,
    delivery,
    coupon,
  );
  return { subtotal, discount, shipping, total };
}
export type Customer = {
  name: string;
  phone: string;
  address: string;
  reference: string;
};
export function validateCustomer(c: Customer, delivery: string) {
  if (!c.name.trim()) return 'Escribe tu nombre o alias.';
  if (!/^[+\d\s()-]{7,20}$/.test(c.phone))
    return 'Escribe un número de WhatsApp válido para confirmar tu pedido.';
  if (delivery === 'home' && (!c.address.trim() || !c.reference.trim()))
    return 'Completa la dirección y una referencia para el envío.';
  return '';
}
export function orderMessage(
  items: CartItem[],
  c: Customer,
  delivery: string,
  code: string,
  coupon = '',
) {
  return formatOrderMessage(
    {
      id: code,
      items,
      customer: c,
      delivery,
      totals: quote(items, delivery, coupon),
    },
    storeConfig,
    'Pedido sujeto a confirmación de stock y entrega.',
  );
}
export { whatsappUrl } from './whatsapp';
