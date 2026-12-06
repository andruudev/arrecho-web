import { useStock } from '../../lib/use-stock';
import { loadStock } from '../../lib/stock-store';
export default function StockStatus({
  id,
  tote = false,
}: {
  id: string;
  tote?: boolean;
}) {
  const stock = useStock();
  if (stock.status === 'error')
    return (
      <div class="stock-note">
        <span>Disponibilidad por confirmar</span>
        <button class="stock-retry" onClick={() => void loadStock(true)}>
          Consultar otra vez
        </button>
      </div>
    );
  if (!stock.rows) return <p class="stock-note">Consultando disponibilidad…</p>;
  const rows = stock.rows.filter((s) =>
    tote ? s.sku.startsWith(id + ':') : s.sku === id,
  );
  return (
    <div class="stock-note" aria-live="polite">
      {rows.length ? (
        rows.map((s) => (
          <span key={s.sku} class={s.quantity ? 'in-stock' : 'out-stock'}>
            {tote ? `${s.sku.slice(id.length + 1)}: ` : ''}
            {s.quantity ? `${s.quantity} disponibles` : 'Agotado por ahora'}
          </span>
        ))
      ) : (
        <span>Disponibilidad por confirmar</span>
      )}
    </div>
  );
}
