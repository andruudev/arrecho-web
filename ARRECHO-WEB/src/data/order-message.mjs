const currency = new Intl.NumberFormat('es-EC', {
  style: 'currency',
  currency: 'USD',
});
export const formatMoney = (value) => currency.format(value);
/** One plain-text order format for browser consultations and canonical server receipts. */
export function formatOrderMessage(
  order,
  config,
  footer = 'Pedido pendiente de confirmación. Aceptamos tarjeta, DeUna, transferencia o efectivo por WhatsApp.',
) {
  const { items, customer, delivery, totals: t } = order;
  return [
    `¡Hola, Arrecho! Pedido ${order.id}`,
    `Cliente: ${customer.name}`,
    ...(customer.phone ? [`WhatsApp: ${customer.phone}`] : []),
    `Entrega: ${delivery === 'home' ? 'Domicilio' : config.stand}`,
    ...(delivery === 'home'
      ? [`Dirección: ${customer.address}`, `Referencia: ${customer.reference}`]
      : []),
    '',
    ...items.map(
      (i) =>
        `${i.quantity} × ${i.name}${i.variant ? ` (${i.variant})` : ''}${i.customText ? ` | Frase de la tote: «${i.customText}»` : ''}${i.customImageId ? ` | Imagen propia: ${i.customImageId}` : ''}${i.pins?.length ? ' | Pines: ' + i.pins.map((p) => `${p.quantity} ${p.name}${p.text ? ` «${p.text}»` : ''} [${p.position}]`).join(', ') : ''} — ${formatMoney(i.price * i.quantity)}`,
    ),
    `Subtotal: ${formatMoney(t.subtotal)}`,
    `Combo: -${formatMoney(t.comboDiscount ?? t.discount)}`,
    ...(t.promotionDiscount
      ? [`Promoción ${t.promotionLabel}: -${formatMoney(t.promotionDiscount)}`]
      : []),
    `Envío: ${formatMoney(t.shipping)}`,
    `TOTAL: ${formatMoney(t.total)}`,
    footer,
  ].join('\n');
}
