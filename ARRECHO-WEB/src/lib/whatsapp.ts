import { storeConfig, type Product, type Tote } from '../data/store';

/** WhatsApp requires an international number, without +, spaces or punctuation. */
export function normalizeWhatsAppNumber(number: string): string {
  const digits = number.replace(/[\s()+.-]/g, '');
  return /^[1-9]\d{7,14}$/.test(digits) ? digits : '';
}
export function isWhatsAppConfigured(number = storeConfig.whatsapp): boolean {
  return Boolean(normalizeWhatsAppNumber(number));
}
export function whatsappUrl(
  message: string,
  number = storeConfig.whatsapp,
): string {
  const phone = normalizeWhatsAppNumber(number);
  return phone
    ? `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
    : '';
}
export const welcomeMessage =
  '¡Hola, Arrecho! Quiero comprar una tote o pines. ¿Me ayudan a elegir y confirmar disponibilidad?';
export function productInquiry(product: Product | Tote): string {
  return `¡Hola, Arrecho! Me interesa comprar ${product.name} (${new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' }).format(product.price)}). ¿Tienen disponibilidad? Quisiera coordinar la entrega y la forma de pago.`;
}
