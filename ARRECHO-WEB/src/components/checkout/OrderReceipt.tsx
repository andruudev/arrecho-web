import { useState } from 'preact/hooks';
import { money, whatsappUrl, type CartItem } from '../../lib/cart';
import type { Receipt } from '../../lib/checkout';
import { isWhatsAppConfigured } from '../../lib/whatsapp';
export default function OrderReceipt({
  receipt,
  items,
  notice,
  onClose,
}: {
  receipt: Receipt;
  items: CartItem[];
  notice: string;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState('');
  return (
    <section class="receipt-layout">
      <div class="receipt-card" id="order-success" tabIndex={-1}>
        <p class="eyebrow">TU MEZCLA YA TIENE NOMBRE Y APELLIDO</p>
        <span class="receipt-mark" aria-hidden="true">
          ✓
        </span>
        <h2>
          ¡De una!
          <br />
          Ahora conversemos.
        </h2>
        <p>
          Tu pedido está guardado. Envía el resumen por WhatsApp para confirmar
          pago y entrega con el equipo.
        </p>
        <div class="receipt-code">
          <span>GUARDA TU CÓDIGO</span>
          <strong>{receipt.id}</strong>
          <span>
            Total del pedido <b>{money(receipt.totals.total)}</b>
          </span>
        </div>
        {receipt.totals.discount > 0 && (
          <p class="saving-note">
            Te llevas {money(receipt.totals.discount)} de ahorro en esta mezcla.
          </p>
        )}
        {isWhatsAppConfigured() && (
          <a
            class="button button-whatsapp full"
            href={whatsappUrl(receipt.message)}
            target="_blank"
            rel="noopener noreferrer"
          >
            Enviar mi resumen por WhatsApp <span>↗</span>
          </a>
        )}
        <button
          class="choice full receipt-copy"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(receipt.message);
              setCopied('Pedido copiado. Ya puedes compartirlo.');
            } catch {
              setCopied('Selecciona el texto del resumen para copiarlo.');
            }
          }}
        >
          Copiar pedido
        </button>
        <p role="status">{copied}</p>
        {notice && <p class="notice">{notice}</p>}
        {items.length > 0 && (
          <p class="notice">
            Tienes {items.reduce((s, i) => s + i.quantity, 0)} productos nuevos
            en tu bolsa.{' '}
            <button class="stock-retry" onClick={onClose}>
              Preparar otro pedido
            </button>
          </p>
        )}
        <a class="text-link" href="/catalogo" onClick={onClose}>
          Seguir mirando la colección ↗
        </a>
        <a class="text-link receipt-favorites" href="/favoritas">
          Ver mi última mezcla ↗
        </a>
        <p class="checkout-hint">
          El pedido aún no está pagado ni confirmado por el equipo. Puedes
          recuperar este resumen en esta pestaña durante dos horas. Cerrarlo no
          cancela el pedido.
        </p>
      </div>
      <div class="receipt-detail">
        <p class="eyebrow">TODO LO QUE ELEGISTE, EN UN SOLO LUGAR</p>
        <h3>Tu resumen para el equipo</h3>
        <pre class="order-preview">{receipt.message}</pre>
        <button class="stock-retry" onClick={onClose}>
          Cerrar y quitar este resumen de la pestaña
        </button>
      </div>
    </section>
  );
}
