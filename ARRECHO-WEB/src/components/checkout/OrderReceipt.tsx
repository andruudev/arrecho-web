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
  const [waClicked, setWaClicked] = useState(false);

  return (
    <section class="receipt-layout">
      <div class="receipt-card" id="order-success" tabIndex={-1}>
        <p class="eyebrow">PASO 1 COMPLETADO · PEDIDO GUARDADO</p>
        <span class="receipt-mark" aria-hidden="true">
          ✓
        </span>
        <h2>
          ¡Listo! Tu pedido
          <br />
          quedó reservado.
        </h2>
        <div class="receipt-steps" aria-label="Estado del pedido">
          <div class="receipt-step done">
            <span aria-hidden="true">✓</span>
            <span>
              <strong>1. Guardado en nuestro sistema:</strong> ya apartamos tus
              productos con el código <b>{receipt.id}</b>.
            </span>
          </div>
          <div class={`receipt-step ${waClicked ? 'done' : 'pending'}`}>
            <span aria-hidden="true">{waClicked ? '✓' : '2'}</span>
            <span>
              <strong>2. Último paso:</strong> pulsa el botón de WhatsApp para
              enviarnos tu pedido y coordinar pago y entrega.
            </span>
          </div>
        </div>
        <div class="receipt-code">
          <span>CÓDIGO DE TU PEDIDO</span>
          <strong>{receipt.id}</strong>
          <span>
            Total a coordinar <b>{money(receipt.totals.total)}</b>
          </span>
        </div>
        {receipt.totals.discount > 0 && (
          <p class="saving-note">
            Ahorraste {money(receipt.totals.discount)} en este pedido.
          </p>
        )}
        {isWhatsAppConfigured() && (
          <a
            class="button button-whatsapp full"
            href={whatsappUrl(receipt.message)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setWaClicked(true)}
          >
            Enviar mi pedido por WhatsApp ahora <span>↗</span>
          </a>
        )}
        {waClicked && (
          <p class="notice" role="status">
            Se abrió WhatsApp con tu pedido listo. Envía ese mensaje en el chat
            para que nuestro equipo te confirme.
          </p>
        )}
        <button
          type="button"
          class="choice full receipt-copy"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(receipt.message);
              setCopied('Pedido copiado. Ya puedes pegarlo en WhatsApp.');
            } catch {
              setCopied('Selecciona el texto de la derecha para copiarlo.');
            }
          }}
        >
          Copiar texto del pedido
        </button>
        <p role="status">{copied}</p>
        {notice && <p class="notice">{notice}</p>}
        {items.length > 0 && (
          <p class="notice">
            Tienes {items.reduce((s, i) => s + i.quantity, 0)} productos nuevos
            en tu carrito.{' '}
            <button type="button" class="stock-retry" onClick={onClose}>
              Volver al carrito para otro pedido
            </button>
          </p>
        )}
        <div class="receipt-links">
          <button
            type="button"
            class="choice full receipt-copy"
            onClick={onClose}
          >
            Seguir comprando (conservar en Mis pedidos)
          </button>
          <a class="text-link" href="/catalogo" onClick={onClose}>
            Ver más productos del catálogo ↗
          </a>
        </div>
        <p class="checkout-hint">
          Tu pedido queda guardado abajo en «Mis pedidos realizados» aunque
          sigas comprando o cierres este aviso.
        </p>
      </div>
      <div class="receipt-detail">
        <p class="eyebrow">RESUMEN DE LO QUE COMPRASTE</p>
        <h3>Detalle del pedido {receipt.id}</h3>
        <pre class="order-preview">{receipt.message}</pre>
        <button type="button" class="stock-retry" onClick={onClose}>
          Ocultar esta tarjeta (seguirá en Mis pedidos)
        </button>
      </div>
    </section>
  );
}
