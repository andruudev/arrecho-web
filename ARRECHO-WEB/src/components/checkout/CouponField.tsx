import { useEffect, useState } from 'preact/hooks';
import { storeConfig } from '../../data/store';
import { normalizeCoupon } from '../../data/promotions.mjs';
import { quote, money, type CartItem } from '../../lib/cart';
export default function CouponField({
  items,
  delivery,
  code,
  onChange,
}: {
  items: CartItem[];
  delivery: string;
  code: string;
  onChange: (code: string) => void;
}) {
  const [draft, setDraft] = useState(code),
    [error, setError] = useState('');
  useEffect(() => {
    setDraft(code);
    setError('');
  }, [code]);
  const campaign = storeConfig.promotions.coupon,
    pricing = quote(items, delivery, code),
    remaining = Math.max(0, campaign.minSubtotal - pricing.qualifyingSubtotal);
  function apply(value = draft) {
    const next = normalizeCoupon(value),
      preview = quote(items, delivery, next);
    if (!next) {
      setError('Escribe tu código para aplicarlo.');
      return;
    }
    if (['invalid', 'minimum'].includes(preview.couponStatus)) {
      setError(preview.couponMessage);
      return;
    }
    setError('');
    setDraft(next);
    onChange(next);
  }
  return (
    <div class="coupon-box">
      <label class="field" htmlFor="discount-code">
        ¿Tienes un código?
      </label>
      <div class="coupon-input-row">
        <input
          id="discount-code"
          value={draft}
          placeholder={campaign.code}
          maxLength={32}
          autoComplete="off"
          autoCapitalize="characters"
          spellcheck={false}
          aria-invalid={!!error}
          aria-describedby="coupon-feedback"
          onInput={(e) => {
            setDraft(e.currentTarget.value);
            setError('');
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              apply();
            }
          }}
        />
        <button
          class="choice"
          type="button"
          disabled={!draft.trim()}
          onClick={() => apply()}
        >
          Aplicar
        </button>
      </div>
      <p
        id="coupon-feedback"
        role="status"
        class={error ? 'error' : code ? 'success' : 'checkout-hint'}
      >
        {error ||
          pricing.couponMessage ||
          `${campaign.percent}% menos desde $${campaign.minSubtotal} en productos. Hasta $${campaign.maxDiscount} de ahorro.`}
      </p>
      {!code && (
        <div class="coupon-discovery">
          {remaining > 0 ? (
            <>
              <progress
                aria-label={`Avance para usar ${campaign.code}`}
                value={Math.min(
                  pricing.qualifyingSubtotal,
                  campaign.minSubtotal,
                )}
                max={campaign.minSubtotal}
              />
              <p>
                Te faltan <strong>{money(remaining)}</strong> en productos,
                después del combo, para usar {campaign.code}.
              </p>
            </>
          ) : (
            <button
              type="button"
              class="stock-retry"
              onClick={() => apply(campaign.code)}
            >
              Aplicar mi {campaign.percent}% con {campaign.code} ↗
            </button>
          )}
        </div>
      )}
      {code && (
        <button class="stock-retry" type="button" onClick={() => onChange('')}>
          Quitar código {code}
        </button>
      )}
    </div>
  );
}
