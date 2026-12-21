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
  readOrderHistory,
  saveOrderToHistory,
  clearOrderHistory,
  subtractOrderedItems,
  type Receipt,
  type OrderRecord,
} from '../../lib/checkout';
import { normalizeCoupon } from '../../data/promotions.mjs';
import { storeConfig, extras, paymentMethods } from '../../data/store';
import { api } from '../../lib/api';
import { errorMessage } from '../../lib/errors';
import { isWhatsAppConfigured } from '../../lib/whatsapp';
import QuickAdd from './QuickAdd';
import CartLine from '../checkout/CartLine';
import OrderReceipt from '../checkout/OrderReceipt';
import CouponField from '../checkout/CouponField';
import {
  addSelectionToCart,
  saveLastMix,
  startCartEdit,
} from '../../lib/shopping';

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
  const [acceptedTerms, setAcceptedTerms] = useState(true);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [code, setCode] = useState(''),
    [error, setError] = useState(''),
    [showErrorPopup, setShowErrorPopup] = useState(false),
    [receipt, setReceipt] = useState<Receipt | null>(null),
    [history, setHistory] = useState<OrderRecord[]>([]),
    [reorderMsg, setReorderMsg] = useState(''),
    [notice, setNotice] = useState('');

  useEffect(() => {
    const update = () => setItems(readCart());
    const initial = readCart();
    setItems(initial);
    if (!initial.length) setReceipt(readReceipt());
    setHistory(readOrderHistory());
    try {
      const coupon = normalizeCoupon(
        sessionStorage.getItem('arrecho-coupon') || '',
      );
      setCode(coupon);
    } catch {}
    setReady(true);
    return subscribe(update);
  }, []);

  useEffect(() => {
    if (!showErrorPopup && !showTermsModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowErrorPopup(false);
        setShowTermsModal(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showErrorPopup, showTermsModal]);

  const pricing = quote(items, delivery, code);
  const campaign = storeConfig.promotions;
  const couponValid = ['applied', 'better'].includes(pricing.couponStatus),
    effectiveCode = couponValid ? code : '';
  const units = items.reduce((n, i) => n + i.quantity, 0);

  function showErr(message: string) {
    setError(message);
    if (message) setShowErrorPopup(true);
  }

  function editItem(key: string) {
    try {
      location.assign(startCartEdit(key));
    } catch (e) {
      showErr(e instanceof Error ? e.message : 'No pudimos abrir la edición.');
    }
  }

  function change(key: string, quantity: number) {
    if (busy) return;
    setError('');
    if (!updateCartQuantity(key, quantity))
      showErr(
        'No pudimos actualizar tu carrito. Revisa que no supere las 50 unidades.',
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

  async function repeatOrder(record: OrderRecord) {
    if (busy) return;
    setBusy(true);
    setReorderMsg('');
    try {
      const result = await addSelectionToCart(record.items);
      if (result.ok) {
        setReceipt(null);
        forgetReceipt();
        setReorderMsg(
          `¡Listo! Agregamos los productos del pedido ${record.id} a tu carrito.`,
        );
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        showErr(result.message);
      }
    } finally {
      setBusy(false);
    }
  }

  async function generate() {
    const validation = validateCustomer(customer, delivery);
    if (validation) {
      showErr(validation);
      return;
    }
    if (!acceptedTerms) {
      showErr(
        'Acepta los términos de uso y protección de datos para confirmar tu pedido.',
      );
      return;
    }
    setError('');
    if (submission.current) return;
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
      const confirmedItems = result.items || snapshot;
      const confirmed: Receipt = {
        ...result,
        items: confirmedItems,
        expires: Date.now() + 2 * 60 * 60 * 1000,
      };
      saveReceipt(confirmed);
      saveLastMix(confirmed.items);
      setHistory(
        saveOrderToHistory({
          id: result.id,
          createdAt: Date.now(),
          delivery,
          items: confirmedItems,
          totals: result.totals,
          message: result.message,
        }),
      );
      setReceipt(confirmed);
      if (!writeCart(subtractOrderedItems(readCart(), snapshot)))
        setNotice(
          'El pedido está guardado, pero no pudimos limpiar tu carrito. Revísalo antes de hacer otro pedido.',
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
      showErr(message);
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
    const missing =
      !!error &&
      ((key === 'name' && !customer.name.trim()) ||
        (key === 'phone' && !/^[+\d\s()-]{7,20}$/.test(customer.phone)) ||
        (delivery === 'home' &&
          ((key === 'address' && !customer.address.trim()) ||
            (key === 'reference' && !customer.reference.trim()))));
    return (
      <label class={`field ${missing ? 'field-invalid' : ''}`}>
        {label}
        <input
          type={type}
          required
          aria-invalid={missing}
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

  const orderHistorySection = history.length > 0 && (
    <section class="order-history" id="mis-pedidos">
      <div class="order-history-head">
        <div>
          <p class="eyebrow">TUS COMPRAS EN ESTE NAVEGADOR</p>
          <h2>Mis pedidos realizados ({history.length})</h2>
          <p class="checkout-hint">
            Aquí quedan guardados tus pedidos anteriores para que nunca pierdas
            tu código ni olvides qué compraste, incluso si sigues comprando.
          </p>
        </div>
        <button
          type="button"
          class="stock-retry"
          onClick={() => {
            if (clearOrderHistory()) setHistory([]);
          }}
        >
          Borrar historial
        </button>
      </div>
      {reorderMsg && (
        <p class="notice" role="status">
          {reorderMsg}
        </p>
      )}
      <div class="order-history-grid">
        {history.map((order) => (
          <article class="order-history-card" key={order.id}>
            <div class="order-history-top">
              <div>
                <strong>{order.id}</strong>
                <small>
                  {new Date(order.createdAt).toLocaleString('es-EC', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}{' '}
                  ·{' '}
                  {order.delivery === 'home'
                    ? 'Envío a domicilio'
                    : 'Retiro en stand'}
                </small>
              </div>
              <strong class="order-history-total">
                {money(order.totals.total)}
              </strong>
            </div>
            <ul class="order-history-items">
              {order.items.map((item, idx) => (
                <li key={idx}>
                  <b>
                    {item.quantity} × {item.name}
                  </b>
                  {item.customText && <span> «{item.customText}»</span>}
                  {item.customImageId && (
                    <span> · 🖼 Diseño {item.customImageId}</span>
                  )}
                  {!!item.pins?.length && (
                    <span>
                      {' '}
                      +{' '}
                      {item.pins
                        .map(
                          (p) =>
                            `${p.quantity} ${p.name}${p.text ? ` («${p.text}»)` : ''}`,
                        )
                        .join(', ')}
                    </span>
                  )}
                </li>
              ))}
            </ul>
            <div class="order-history-actions">
              {isWhatsAppConfigured() && (
                <a
                  class="button button-whatsapp"
                  href={whatsappUrl(order.message)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Enviar por WhatsApp ↗
                </a>
              )}
              <button
                type="button"
                class="choice"
                disabled={busy}
                onClick={() => void repeatOrder(order)}
              >
                Volver a pedir esto
              </button>
            </div>
            <details class="compact-accordion">
              <summary>Ver resumen completo</summary>
              <pre class="order-preview">{order.message}</pre>
            </details>
          </article>
        ))}
      </div>
    </section>
  );

  if (!ready)
    return <p class="checkout-loading">Cargando tu carrito y pedidos…</p>;

  if (receipt)
    return (
      <>
        <OrderReceipt
          receipt={receipt}
          items={items}
          notice={notice}
          onClose={closeReceipt}
        />
        {orderHistorySection}
      </>
    );

  if (!items.length)
    return (
      <>
        <div class="empty checkout-empty">
          <span aria-hidden="true">♡</span>
          <h2>
            Tu carrito está vacío
            <br />
            por ahora.
          </h2>
          <p>
            Elige una tote beige ($12), agrega pines reciclados ($2) o explora
            los combos del catálogo.
          </p>
          <div class="actions">
            <a class="button" href="/armar-tote">
              Personalizar mi tote <span>↗</span>
            </a>
            <a class="choice" href="/catalogo">
              Ver catálogo y combos
            </a>
          </div>
        </div>
        {orderHistorySection}
      </>
    );

  return (
    <>
      <div class="checkout-path" aria-label="Pasos de tu compra">
        <span class="current">
          <b>01</b> Revisa tu carrito
        </span>
        <span class="current">
          <b>02</b> Tus datos y entrega
        </span>
        <span>
          <b>03</b> WhatsApp y pago
        </span>
      </div>
      <div class="checkout checkout-v2">
        <div class="checkout-bag">
          <div class="bag-heading">
            <div>
              <p class="eyebrow">PASO 1 · TU CARRITO</p>
              <h2>
                Tus productos
                <br />
                seleccionados.
              </h2>
            </div>
            <span>
              {units} {units === 1 ? 'producto' : 'productos'}
            </span>
          </div>
          {reorderMsg && (
            <p class="notice" role="status">
              {reorderMsg}
            </p>
          )}
          {items.map((i) => (
            <CartLine
              key={i.key}
              i={i}
              busy={busy}
              change={change}
              onEdit={editItem}
            />
          ))}
          <div class="cart-quick-links">
            <a class="text-link continue-shopping" href="/armar-tote">
              + Personalizar otra tote
            </a>
            <a class="text-link continue-shopping" href="/catalogo">
              ← Seguir viendo el catálogo
            </a>
          </div>
          <details class="compact-accordion cart-upsell-accordion">
            <summary>
              ¿Quieres sumar pines sueltos o llavero? ({extras.length} extras)
            </summary>
            <div class="upsell-grid">
              {extras
                .filter((p) => !items.some((i) => i.key === p.id))
                .map((product) => (
                  <article key={product.id}>
                    <span aria-hidden="true">{product.symbol}</span>
                    <h4>{product.name}</h4>
                    <strong>{money(product.price)}</strong>
                    <QuickAdd product={product} />
                  </article>
                ))}
            </div>
          </details>
          {history.length > 0 && (
            <p class="checkout-hint">
              ¿Buscas una compra anterior?{' '}
              <a class="text-link" href="#mis-pedidos">
                Ver mis pedidos realizados ({history.length}) ↓
              </a>
            </p>
          )}
        </div>
        <aside class="checkout-summary">
          <div class="summary-box checkout-summary-card">
            <p class="eyebrow">PASO 2 · ENTREGA Y CONFIRMACIÓN</p>
            <h2>Finalizar pedido.</h2>
            <form
              noValidate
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
                  <h3>¿Cómo quieres recibirlo?</h3>
                </div>
                <div class="delivery-options">
                  {[
                    ['stand', 'Retiro en stand', 'Gratis · sin costo de envío'],
                    [
                      'home',
                      'Envío a domicilio',
                      `Envío referencial ${money(storeConfig.shipping)}`,
                    ],
                  ].map(([value, label, hint]) => (
                    <button
                      key={value}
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
                    {storeConfig.stand}. Te escribiremos por WhatsApp para
                    confirmar el horario y tener listo tu pedido.
                  </p>
                ) : (
                  <p class="checkout-hint">
                    Confirmamos cobertura y tarifa exacta contigo por WhatsApp
                    antes de cobrar.
                  </p>
                )}
                {field(
                  'name',
                  delivery === 'stand'
                    ? 'Tu nombre o alias *'
                    : 'Tu nombre completo *',
                  'text',
                  'Ej.: Camila Pérez',
                )}
                {field(
                  'phone',
                  'Tu número de WhatsApp *',
                  'tel',
                  'Ej.: 0991234567',
                )}
                {delivery === 'home' && (
                  <>
                    {field(
                      'address',
                      'Sector y dirección *',
                      'text',
                      'Calle, número, barrio o sector',
                    )}
                    {field(
                      'reference',
                      'Referencia para llegar *',
                      'text',
                      'Edificio, color de casa, local cercano…',
                    )}
                  </>
                )}

                <div class="data-privacy-box">
                  <p class="privacy-badge">
                    🔒 <strong>Tus datos están 100% seguros:</strong> solo
                    usamos tu nombre y WhatsApp para coordinar tu pedido. Nunca
                    los vendemos ni compartimos.
                  </p>
                  <label class="terms-check">
                    <input
                      type="checkbox"
                      checked={acceptedTerms}
                      onChange={(e) => {
                        setAcceptedTerms(e.currentTarget.checked);
                        setError('');
                      }}
                    />
                    <span>
                      Acepto los{' '}
                      <button
                        type="button"
                        class="stock-retry"
                        onClick={() => setShowTermsModal(true)}
                      >
                        términos y privacidad de datos
                      </button>
                    </span>
                  </label>
                </div>

                <div class="payment-methods-box">
                  <small>MÉTODOS DE PAGO ACEPTADOS</small>
                  <ul>
                    {paymentMethods.map((method) => (
                      <li key={method}>{method}</li>
                    ))}
                  </ul>
                </div>

                <div class="totals">
                  <div>
                    <span>Productos</span>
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
                      <span>Cupón {pricing.promotionLabel}</span>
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
                      {pricing.shipping ? money(pricing.shipping) : 'Gratis'}
                    </span>
                  </div>
                  <div class="grand">
                    <span>Total</span>
                    <span>{money(pricing.total)}</span>
                  </div>
                </div>
                {pricing.discount > 0 && (
                  <div class="savings-pill">
                    ✳ Estás ahorrando {money(pricing.discount)} en este pedido.
                  </div>
                )}
                {error && (
                  <p class="error checkout-inline-error" role="alert">
                    {error}
                  </p>
                )}
                <button
                  class="button full checkout-submit"
                  type="submit"
                  disabled={busy}
                >
                  {busy
                    ? 'Guardando tu pedido…'
                    : 'Confirmar pedido y reservar'}
                  <span aria-hidden="true">→</span>
                </button>
                <div class="checkout-flow-info">
                  <strong>¿Qué pasa cuando confirmas?</strong>
                  <p>
                    1) Guardamos tu pedido en nuestro sistema y apartamos tus
                    unidades. 2) Se abre tu comprobante para enviarlo por
                    WhatsApp y elegir cómo pagar (tarjeta, DeUna, transferencia
                    o efectivo).
                  </p>
                </div>
              </fieldset>
            </form>
            <p class="checkout-no-payment">
              Aquí todavía no se realiza ningún cobro en línea.
            </p>
          </div>
        </aside>
      </div>
      {orderHistorySection}

      {showErrorPopup && error && (
        <div
          class="modal-backdrop"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="checkout-error-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowErrorPopup(false);
          }}
        >
          <div class="modal-card modal-error">
            <span class="modal-badge error-badge" aria-hidden="true">
              !
            </span>
            <h2 id="checkout-error-title">Falta revisar algo en tu pedido</h2>
            <p class="modal-note">{error}</p>
            <div class="modal-actions">
              <button
                type="button"
                class="button full"
                onClick={() => {
                  setShowErrorPopup(false);
                  const invalid = document.querySelector<HTMLInputElement>(
                    '[aria-invalid="true"]',
                  );
                  invalid?.focus();
                }}
              >
                Revisar y corregir
              </button>
              {isWhatsAppConfigured() && (
                <a
                  class="choice full"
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
                  Consultar carrito por WhatsApp ↗
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {showTermsModal && (
        <div
          class="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="terms-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowTermsModal(false);
          }}
        >
          <div class="modal-card">
            <span class="modal-badge success-badge" aria-hidden="true">
              🔒
            </span>
            <h2 id="terms-modal-title">Términos y protección de datos</h2>
            <p class="modal-note">
              En <strong>Arrecho</strong> cuidamos tu privacidad. Tu nombre,
              número de WhatsApp, dirección y diseños personalizados se utilizan{' '}
              <strong>únicamente</strong> para preparar, reservar y coordinar la
              entrega y pago de tu pedido.
            </p>
            <p class="modal-note">
              Tus datos están <strong>100% seguros</strong>: no vendemos,
              cedemos ni enviamos spam publicitario con tu información. Si
              subiste una imagen personalizada, solo nuestro equipo la usa para
              estampar tu tote.
            </p>
            <div class="modal-actions">
              <button
                type="button"
                class="button full"
                onClick={() => {
                  setAcceptedTerms(true);
                  setShowTermsModal(false);
                }}
              >
                Aceptar y continuar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
