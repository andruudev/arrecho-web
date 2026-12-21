import { useState } from 'preact/hooks';
import type { ToteCombo } from '../../data/store';
import { addSelectionToCart, itemFromDesign } from '../../lib/shopping';
import { useStock } from '../../lib/use-stock';
import { checkAvailability } from '../../lib/inventory';

export default function ComboAdd({ combo }: { combo: ToteCombo }) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [ok, setOk] = useState(true);
  const stock = useStock();

  const item = itemFromDesign({
    tote: combo.toteId,
    variant: 'Crudo natural',
    counts: combo.counts,
    points: {},
  });
  const soldOut = stock.rows
    ? checkAvailability([item], stock.rows).shortages.length > 0
    : false;

  async function add() {
    if (busy || soldOut) return;
    setBusy(true);
    setStatus('');
    try {
      const result = await addSelectionToCart([item]);
      setOk(result.ok);
      setStatus(result.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div class="combo-add-actions">
      <button
        type="button"
        class="button full"
        disabled={busy || soldOut}
        onClick={() => void add()}
      >
        {busy
          ? 'Agregando…'
          : soldOut
            ? 'Sin stock por ahora'
            : `Agregar combo ($${combo.price}) +`}
      </button>
      {status && (
        <p role="status" class={ok ? 'success' : 'error'}>
          {status}{' '}
          {ok && (
            <a class="text-link" href="/carrito">
              Ir al carrito →
            </a>
          )}
        </p>
      )}
    </div>
  );
}
