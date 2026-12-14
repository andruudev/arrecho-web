import { useEffect, useState } from 'preact/hooks';
import { readCart, subscribe } from '../../lib/cart';
export default function CartBadge() {
  const [n, setN] = useState(0);
  useEffect(() => {
    const update = () => setN(readCart().reduce((s, i) => s + i.quantity, 0));
    update();
    return subscribe(update);
  }, []);
  return (
    <a class="cart-link" href="/carrito" aria-label={`Carrito: ${n} productos`}>
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M6 7h12l-1 13H7L6 7z" />
        <path d="M9 7V5a3 3 0 0 1 6 0v2" />
      </svg>
      <span class="cart-link-label">Carrito</span>{' '}
      <span key={n} class={`cart-count ${n > 0 ? 'cart-count-updated' : ''}`}>
        {n}
      </span>
    </a>
  );
}
