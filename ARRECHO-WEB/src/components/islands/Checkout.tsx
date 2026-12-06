import { useEffect, useRef, useState } from 'preact/hooks';
import {
  readCart,
  writeCart,
  updateCartQuantity,
  subscribe,
  money,
  quote,
  validateCustomer,
  orderMessage,
  whatsappUrl,
  type CartItem,
  type Customer,
} from '../../lib/cart';
import {
  readReceipt,
  saveReceipt,
  forgetReceipt,
  subtractOrderedItems,
  type Receipt,
} from '../../lib/checkout';
import { normalizeCoupon } from '../../data/promotions.mjs';
import { storeConfig, extras } from '../../data/store';
import { api } from '../../lib/api';
import { errorMessage } from '../../lib/errors';
import { isWhatsAppConfigured } from '../../lib/whatsapp';
import QuickAdd from './QuickAdd';
import CartLine from '../checkout/CartLine';
import OrderReceipt from '../checkout/OrderReceipt';
import CouponField from '../checkout/CouponField';
import { saveLastMix, startCartEdit } from '../../lib/shopping';

export default function Checkout() {
  const request = useRef({ payload: '', key: '' });
  const submission = useRef(false);
  const [busy, setBusy] = useState(false),
    [items, setItems] = useState<CartItem[]>([]),
    [ready, setReady] = useState(false),
    [delivery, setDelivery] = useState('stand');
  const [customer, setCustomer] = useState<Customer>({
    name: '',
    phone: '',
    address: '',
    reference: '',
  });
  const [code, setCode] = useState(''),
    [error, setError] = useState(''),
    [receipt, setReceipt] = useState<Receipt | null>(null),
    [notice, setNotice] = useState('');
  useEffect(() => {
    const update = () => setItems(readCart());
    const initial = readCart();
    setItems(initial);
    if (!initial.length) setReceipt(readReceipt());
    try {
      const coupon = normalizeCoupon(
        sessionStorage.getItem('arrecho-coupon') || '',
      );
      setCode(coupon);
    } catch {}
    setReady(true);
    return subscribe(update);
  }, []);
  const pricing = quote(items, delivery, code);
  const campaign = storeConfig.promotions;
  const couponValid = ['applied', 'better'].includes(pricing.couponStatus),
    effectiveCode = couponValid ? code : '';
  const units = items.reduce((n, i) => n + i.quantity, 0);
  function editItem(key: string) {
    try {
      location.assign(startCartEdit(key));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pudimos abrir la edición.');
    }
  }
  function change(key: string, quantity: number) {
    if (busy) return;
    setError('');
    if (!updateCartQuantity(key, quantity))
      setError(
        'No pudimos actualizar tu bolsa. Revisa que no supere las 50 unidades.',
      );
  }
  function changeCoupon(next: string) {
    setCode(next);
    try {
      if (next) sessionStorage.setItem('arrecho-coupon', next);
      else sessionStorage.removeItem('arrecho-coupon');
    } catch {}
  }
  function removeCoupon() {
    changeCoupon('');
  }
  async function generate() {
    const validation = validateCustomer(customer, delivery);
    setError(validation);
    if (validation || submission.current) return;
    submission.current = true;
    setBusy(true);
    try {
      const snapshot = items.map((item) => ({
        ...item,
        pins: item.pins?.map((pin) => ({ ...pin })),
      }));
      const payload = JSON.stringify({
        items: snapshot,
        customer,
        delivery,
        coupon: effectiveCode,
      });
      const digest = Array.from(
        new Uint8Array(
          await crypto.subtle.digest(
            'SHA-256',
            new TextEncoder().encode(payload),
          ),
        ),
      )
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      if (request.current.payload !== payload) {
        let saved;
        try {
          saved = JSON.parse(
            sessionStorage.getItem('arrecho-order-request') || 'null',
          );
        } catch {}
        request.current = {
          payload,
          key:
            saved?.digest === digest && typeof saved.key === 'string'
              ? saved.key
              : crypto.randomUUID(),
        };
        try {
          sessionStorage.setItem(
            'arrecho-order-request',
            JSON.stringify({ digest, key: request.current.key }),
          );
        } catch {}
      }
      const result = await api<{
        id: string;
        message: string;
        totals: Receipt['totals'];
        items?: CartItem[];
      }>('/orders', {
        method: 'POST',
        body: JSON.stringify({
          ...JSON.parse(payload),
          idempotency: request.current.key,
        }),
      });
      const confirmed: Receipt = {
        ...result,
        items: result.items || snapshot,
        expires: Date.now() + 2 * 60 * 60 * 1000,
      };
      saveReceipt(confirmed);
      saveLastMix(confirmed.items);
      setReceipt(confirmed);
      if (!writeCart(subtractOrderedItems(readCart(), snapshot)))
        setNotice(
          'El pedido está guardado, pero no pudimos actualizar tu bolsa. Revísala antes de hacer otro pedido.',
        );
      request.current = { payload: '', key: '' };
      try {
        sessionStorage.removeItem('arrecho-order-request');
      } catch {}
      removeCoupon();
      requestAnimationFrame(() =>
        document.getElementById('order-success')?.focus(),
      );
    } catch (e: unknown) {
      const message = errorMessage(e);
      setError(message);
      if (message.includes('cancelado')) {
        request.current = { payload: '', key: '' };
        try {
          sessionStorage.removeItem('arrecho-order-request');
        } catch {}
      }
    } finally {
      submission.current = false;
      setBusy(false);
    }
  }
  function closeReceipt() {
    forgetReceipt();
    setReceipt(null);
    setNotice('');
  }
  function field(
    key: keyof Customer,
    label: string,
    type = 'text',
    placeholder = '',
  ) {
    return (
      <label class="field">
        {label}
        <input
          type={type}
          required
          maxLength={key === 'name' ? 100 : key === 'phone' ? 20 : 300}
          autoComplete={
            key === 'name'
              ? 'name'
              : key === 'phone'
                ? 'tel'
                : key === 'address'
                  ? 'street-address'
                  : 'off'
          }
          value={customer[key]}
          placeholder={placeholder}
          onInput={(e) => {
            setCustomer({ ...customer, [key]: e.currentTarget.value });
            setError('');
          }}
        />
      </label>
    );
  }
  if (!ready)
    return <p class="checkout-loading">Estamos preparando tu mezcla…</p>;
  if (receipt)
    return (
      <OrderReceipt
        receipt={receipt}
        items={items}
        notice={notice}
        onClose={closeReceipt}
      />
    );
  if (!items.length)
    return (
      <div class="empty checkout-empty">
        <span aria-hidden="true">♡</span>
        <h2>
          Aquí cabe
          <br />
          tu próxima favorita.
        </h2>
        <p>
          Tu bolsa está vacía. Elige una expresión, súmale tus pines y ponle
          algo de ti.
        </p>
        <div class="actions">
          <a class="button" href="/armar-tote">
            Armar mi tote <span>↗</span>
          </a>
          <a class="text-link" href="/catalogo">
            Ver la colección
          </a>
        </div>
      </div>
    );
  return (
    <>
      <div class="checkout-path" aria-label="Pasos de tu compra">
        <span class="current">
          <b>01</b> Tu mezcla
        </span>
        <span>
          <b>02</b> Tu entrega
        </span>
        <span>
          <b>03</b> WhatsApp y listo
        </span>
      </div>
      <div class="checkout checkout-v2">
        <div class="checkout-bag">
          <div class="bag-heading">
            <div>
              <p class="eyebrow">LO BUENO SE LLEVA</p>
              <h2>
                Te estás llevando
                <br />
                una buena mezcla.
              </h2>
            </div>
            <span>
              {units} {units === 1 ? 'producto' : 'productos'}
            </span>
          </div>
          {items.map((i) => (
            <CartLine
              key={i.key}
              i={i}
              busy={busy}
              change={change}
              onEdit={editItem}
            />
          ))}

          <a class="text-link continue-shopping" href="/catalogo">
            ← Seguir mirando la colección
          </a>
          <div class="purchase-assurance">
            <span>✳ Pines con otra vida</span>
            <span>♡ Tu frase, tu estilo</span>
            <span>↗ Confirmación por WhatsApp</span>
          </div>
          <div class="cart-upsell">
            <p class="eyebrow">UN DETALLE MÁS Y QUEDA PINTADA</p>
            <h3>Para ti o para alguien que te cae bacán.</h3>
            <div class="upsell-grid">
              {extras
                .filter((p) => !items.some((i) => i.key === p.id))
                .slice(0, 2)
                .map((product) => (
                  <article>
                    <span aria-hidden="true">{product.symbol}</span>
                    <h4>{product.name}</h4>
                    <strong>{money(product.price)}</strong>
                    <QuickAdd product={product} />
                  </article>
                ))}
            </div>
          </div>
        </div>
        <aside class="checkout-summary">
          <div class="summary-box checkout-summary-card">
            <p class="eyebrow">TU PRÓXIMO PLAN EMPIEZA AQUÍ</p>
            <h2>Un último detalle.</h2>
            <form
              aria-busy={busy}
              onSubmit={(e) => {
                e.preventDefault();
                void generate();
              }}
            >
              <fieldset disabled={busy} class="checkout-fields">
                {campaign.coupon.enabled && (
                  <CouponField
                    items={items}
                    delivery={delivery}
                    code={code}
                    onChange={changeCoupon}
                  />
                )}
                <div class="delivery-heading">
                  <span>02</span>
                  <h3>¿Cómo llega a tus manos?</h3>
                </div>
                <div class="delivery-options">
                  {[
                    ['stand', 'Nos vemos en el stand', 'Retiro sin costo'],
                    [
                      'home',
                      'Llévenmela a casa',
                      `Envío referencial ${money(storeConfig.shipping)}`,
                    ],
                  ].map(([value, label, hint]) => (
                    <button
                      type="button"
                      class={`delivery-choice ${delivery === value ? 'active' : ''}`}
                      aria-pressed={delivery === value}
                      onClick={() => {
                        setDelivery(value);
                        setError('');
                      }}
                    >
                      <span aria-hidden="true">
                        {value === 'stand' ? '↗' : '⌂'}
                      </span>
                      <span>
                        <strong>{label}</strong>
                        <small>{hint}</small>
                      </span>
                      <span aria-hidden="true">
                        {delivery === value ? '✓' : ''}
                      </span>
                    </button>
                  ))}
                </div>
                {delivery === 'stand' ? (
                  <p class="checkout-hint">
                    {storeConfig.stand}. Confirma lugar y horario con el equipo
                    antes de ir.
                  </p>
                ) : (
                  <p class="checkout-hint">
                    Cobertura y tarifa final se confirman por WhatsApp antes de
                    pagar.
                  </p>
                )}
                {field(
                  'name',
                  delivery === 'stand'
                    ? 'Tu nombre o como te conocen'
                    : 'Tu nombre completo',
                  'text',
                  '¿Cómo te llamamos?',
                )}
                {delivery === 'home' && (
                  <>
                    {field('phone', 'Tu WhatsApp', 'tel', 'Ej.: 0991234567')}
                    {field(
                      'address',
                      'Sector y dirección',
                      'text',
                      'Calle, número, barrio o sector',
                    )}
                    {field(
                      'reference',
                      'Una referencia para encontrarte',
                      'text',
                      'Edificio, color de casa, local cercano…',
                    )}
                  </>
                )}
                <div class="totals">
                  <div>
                    <span>Tus productos</span>
                    <span>{money(pricing.subtotal)}</span>
                  </div>
                  {pricing.comboDiscount > 0 && (
                    <div class="discount-row">
                      <span>Combo tote + pines</span>
                      <span>−{money(pricing.comboDiscount)}</span>
                    </div>
                  )}
                  {pricing.promotionDiscount > 0 && (
                    <div class="discount-row">
                      <span>{pricing.promotionLabel}</span>
                      <span>−{money(pricing.promotionDiscount)}</span>
                    </div>
                  )}
                  <div>
                    <span>
                      {delivery === 'stand'
                        ? 'Retiro en stand'
                        : 'Envío referencial'}
                    </span>
                    <span>
                      {pricing.shipping ? money(pricing.shipping) : 'Sin costo'}
                    </span>
                  </div>
                  <div class="grand">
                    <span>Total</span>
                    <span>{money(pricing.total)}</span>
                  </div>
                </div>
                {pricing.discount > 0 && (
                  <div class="savings-pill">
                    ✳ Te estás ahorrando {money(pricing.discount)}.
                  </div>
                )}
                <p class="error" role="alert">
                  {error}
                </p>
                {error && isWhatsAppConfigured() && (
                  <a
                    class="text-link"
                    href={whatsappUrl(
                      orderMessage(
                        items,
                        customer,
                        delivery,
                        'CONSULTA SIN RESERVA',
                        effectiveCode,
                      ),
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Consultar esta bolsa sin reservar ↗
                  </a>
                )}
                <button
                  class="button full checkout-submit"
                  type="submit"
                  disabled={busy}
                >
                  {busy ? 'Guardando tu mezcla…' : 'Reservar mi mezcla'}
                  <span aria-hidden="true">↗</span>
                </button>
                <p class="checkout-hint">
                  Al reservar guardamos tu pedido y apartamos sus unidades.
                  Después envías el resumen por WhatsApp y coordinamos pago y
                  entrega.
                </p>
              </fieldset>
            </form>
            <p class="checkout-no-payment">
              Aquí todavía no se realiza ningún cobro.
            </p>
          </div>
        </aside>
      </div>
    </>
  );
}
