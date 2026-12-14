import { useState } from 'preact/hooks';
import { addSelectionToCart } from '../../lib/shopping';
import { whatsappUrl, productInquiry } from '../../lib/whatsapp';
import { useStock } from '../../lib/use-stock';
import { productAvailability } from '../../lib/inventory';
import type { Product } from '../../data/store';
export default function QuickAdd({ product }: { product: Product }) {
  const [status, setStatus] = useState(''),
    [busy, setBusy] = useState(false);
  const stock = useStock();
  const href = whatsappUrl(productInquiry(product)),
    quantity = productAvailability(stock.rows, product.id);
  async function add() {
    if (busy) return;
    setBusy(true);
    setStatus('');
    try {
      const result = await addSelectionToCart([
        {
          key: product.id,
          name: product.name,
          price: product.price,
          quantity: 1,
        },
      ]);
      setStatus(result.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button
        class="button full"
        disabled={busy || quantity === 0}
        onClick={() => void add()}
      >
        {busy
          ? 'Comprobando…'
          : quantity === 0
            ? 'Agotado por ahora'
            : 'Agregar al carrito +'}
      </button>
      {href && (
        <a
          class="whatsapp-link product-whatsapp"
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Consultar ${product.name} por WhatsApp`}
        >
          {quantity === 0
            ? 'Consultar disponibilidad'
            : 'Consultar por WhatsApp'}{' '}
          ↗
        </a>
      )}
      {status && (
        <p
          role="status"
          class={status.includes('Ya está') ? 'success' : 'error'}
        >
          {status}{' '}
          {status.includes('Ya está') && (
            <a class="text-link" href="/carrito">
              Ir al carrito →
            </a>
          )}
        </p>
      )}
    </>
  );
}
