/** Public campaign rules. Change here and redeploy web + API together. */
export const promotionConfig = {
  coupon: {
    enabled: true,
    code: 'DEUNA10',
    percent: 10,
    minSubtotal: 20,
    maxDiscount: 5,
  },
  duo: { enabled: false, totesPerGroup: 2, discount: 2 },
};
export function normalizeCoupon(value) {
  return typeof value === 'string'
    ? value.trim().toUpperCase().slice(0, 32)
    : '';
}
const cents = (value) => Math.round(value * 100);
export function quoteOrder(items, delivery = 'stand', config, coupon = '') {
  const campaign = config.promotions || promotionConfig,
    code = normalizeCoupon(coupon);
  const subtotalCents = items.reduce(
    (s, i) => s + cents(i.price) * i.quantity,
    0,
  );
  const comboCents = Math.min(
    subtotalCents,
    items.reduce(
      (s, i) =>
        s +
        (i.toteId &&
        (i.pins || []).reduce((n, p) => n + p.quantity, 0) >= config.comboPins
          ? cents(config.comboDiscount) * i.quantity
          : 0),
      0,
    ),
  );
  const eligible = Math.max(0, subtotalCents - comboCents);
  const toteCount = items.reduce((n, i) => n + (i.toteId ? i.quantity : 0), 0);
  const duoCents = campaign.duo.enabled
    ? Math.min(
        eligible,
        Math.floor(toteCount / campaign.duo.totesPerGroup) *
          cents(campaign.duo.discount),
      )
    : 0;
  let couponStatus = code ? 'invalid' : 'none',
    couponMessage = code
      ? 'Ese código no está activo. Revisa cómo está escrito.'
      : '',
    couponCents = 0;
  if (code && campaign.coupon.enabled && code === campaign.coupon.code) {
    if (eligible < cents(campaign.coupon.minSubtotal)) {
      couponStatus = 'minimum';
      couponMessage = `Este código aplica desde $${campaign.coupon.minSubtotal} en productos, después del descuento de combo.`;
    } else {
      couponStatus = 'applied';
      couponMessage = `Código ${code} aplicado.`;
      couponCents = Math.min(
        eligible,
        cents(campaign.coupon.maxDiscount),
        Math.round((eligible * campaign.coupon.percent) / 100),
      );
    }
  }
  const useCoupon = couponCents > 0 && couponCents >= duoCents;
  const promotionCents = useCoupon ? couponCents : duoCents;
  if (couponCents > 0 && !useCoupon) {
    couponStatus = 'better';
    couponMessage =
      'Tu código es válido. Aplicamos el descuento de dos totes porque te ahorra más.';
  }
  const shippingCents =
    delivery === 'home' && items.length ? cents(config.shipping) : 0;
  return {
    subtotal: subtotalCents / 100,
    comboDiscount: comboCents / 100,
    promotionDiscount: promotionCents / 100,
    discount: (comboCents + promotionCents) / 100,
    shipping: shippingCents / 100,
    total: (eligible - promotionCents + shippingCents) / 100,
    promotionLabel: useCoupon ? code : duoCents ? 'Dúo de panas' : '',
    couponCode: code,
    couponStatus,
    couponMessage,
    qualifyingSubtotal: eligible / 100,
  };
}
