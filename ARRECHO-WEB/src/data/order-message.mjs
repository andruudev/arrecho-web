const currency = new Intl.NumberFormat('es-EC', {
  style: 'currency',
  currency: 'USD',
});
export const formatMoney = (value) => currency.format(value);
const pinSummary = (pin) =>
  `${pin.quantity}× ${pin.name}${pin.text ? ` «${pin.text}»` : ''}`;

function itemSummary(item) {
  const lines = [
    `🛍️ ${item.quantity}× ${item.name}${item.variant ? ` · ${item.variant}` : ''} — ${formatMoney(item.price * item.quantity)}`,
  ];
  if (item.customText) lines.push(`   💬 Frase: «${item.customText}»`);
  if (item.customImageId)
    lines.push(`   🖼️ Imagen propia: ${item.customImageId}`);
  if (item.pins?.length)
    lines.push(`   📌 ${item.pins.map(pinSummary).join(' · ')}`);
  return lines.join('\n');
}

/** Compact order format for browser consultations and canonical server receipts. */
export function formatOrderMessage(
  order,
  config,
  footer = '💬 Confirmamos stock, entrega y pago por aquí.',
) {
  const { items, customer, delivery, totals: t } = order;
  return [
    `👋 *Pedido ${order.id}*`,
    `👤 ${customer.name}${customer.phone ? ` · 📱 ${customer.phone}` : ''}`,
    `📍 ${delivery === 'home' ? 'Domicilio' : config.stand}`,
    ...(delivery === 'home'
      ? [`   ${customer.address} · Ref: ${customer.reference}`]
      : []),
    '',
    ...items.flatMap((item) => itemSummary(item).split('\n')),
    `💰 Subtotal: ${formatMoney(t.subtotal)}`,
    ...(t.comboDiscount ? [`🎉 Combo: -${formatMoney(t.comboDiscount)}`] : []),
    ...(t.promotionDiscount
      ? [`🏷️ ${t.promotionLabel}: -${formatMoney(t.promotionDiscount)}`]
      : []),
    ...(t.shipping ? [`🚚 Envío: ${formatMoney(t.shipping)}`] : []),
    `✅ *TOTAL: ${formatMoney(t.total)}*`,
    ...(footer ? ['', footer] : []),
  ].join('\n');
}
