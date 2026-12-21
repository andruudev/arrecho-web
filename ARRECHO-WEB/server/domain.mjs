import { quoteOrder } from '../src/data/promotions.mjs';
export { quoteOrder };
import {
  normalizePhrase,
  phraseError,
  customToteError,
  isValidImageId,
  personalizationLimits,
} from '../src/data/personalization.mjs';
export function requirements(items) {
  const need = {};
  const add = (sku, quantity) => {
    need[sku] = (need[sku] || 0) + quantity;
  };
  for (const item of items) {
    if (item.toteId) {
      add(`${item.toteId}:${item.variant}`, item.quantity);
      for (const pin of item.pins || [])
        add(pin.id, pin.quantity * item.quantity);
    } else add(item.key, item.quantity);
  }
  return need;
}
export function hydrateItems(raw, catalog) {
  if (!Array.isArray(raw) || !raw.length || raw.length > 50)
    throw Error('La bolsa está vacía o supera el límite.');
  return raw.map((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item))
      throw Error('Producto inválido.');
    if (
      !Number.isInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > 50
    )
      throw Error('Cantidad inválida.');
    if (item.toteId) {
      const tote = catalog.totes.find((t) => t.id === item.toteId);
      if (!tote || !catalog.variants.includes(item.variant))
        throw Error('Tote o tela inválida.');
      if (!Array.isArray(item.pins) || item.pins.length > catalog.pines.length)
        throw Error('Pines inválidos.');
      let customText, customImageId;
      if (tote.customizable) {
        const error = customToteError({
          customText: item.customText,
          customImageId: item.customImageId,
        });
        if (error) throw Error('Para tu tote: ' + error);
        const normalized = normalizePhrase(item.customText);
        if (normalized) customText = normalized;
        if (isValidImageId(item.customImageId))
          customImageId = item.customImageId;
      }
      const seen = new Set();
      const pins = item.pins.map((p) => {
        if (!p || typeof p !== 'object' || Array.isArray(p))
          throw Error('Pin inválido.');
        const pin = catalog.pines.find((v) => v.id === p.id);
        if (
          !pin ||
          seen.has(p.id) ||
          !Number.isInteger(p.quantity) ||
          p.quantity < 1 ||
          p.quantity > 5 ||
          typeof p.position !== 'string' ||
          p.position.length > 500
        )
          throw Error('Pin inválido.');
        seen.add(p.id);
        let text;
        if (pin.customizable) {
          const error = phraseError(p.text, 'pin');
          if (error) throw Error('Para tu pin: ' + error);
          text = normalizePhrase(p.text);
        }
        return {
          ...(text ? { text } : {}),
          id: pin.id,
          name: pin.name,
          price: pin.price,
          quantity: p.quantity,
          position: p.position,
        };
      });
      if (
        pins.reduce((s, p) => s + p.quantity, 0) > personalizationLimits.maxPins
      )
        throw Error('Puedes elegir hasta 12 pines por tote.');
      return {
        ...(customText ? { customText } : {}),
        ...(customImageId ? { customImageId } : {}),
        key: String(item.key).slice(0, 2000),
        toteId: tote.id,
        variant: item.variant,
        name: `Tote ${tote.name}`,
        quantity: item.quantity,
        pins,
        price: tote.price + pins.reduce((s, p) => s + p.price * p.quantity, 0),
      };
    }
    const product = catalog.extras.find((p) => p.id === item.key);
    if (!product) throw Error('Producto inválido.');
    return {
      key: product.id,
      name: product.name,
      price: product.price,
      quantity: item.quantity,
    };
  });
}
export function calculate(items, delivery, config, coupon = '') {
  const { subtotal, discount, shipping, total } = quoteOrder(
    items,
    delivery,
    config,
    coupon,
  );
  return { subtotal, discount, shipping, total };
}
export { orderTransitions as nextStatuses } from '../src/data/order-status.mjs';
