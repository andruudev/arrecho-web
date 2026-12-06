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
      Bolsa{' '}
      <span key={n} class={n > 0 ? 'cart-count-updated' : ''}>
        {n}
      </span>
    </a>
  );
}
