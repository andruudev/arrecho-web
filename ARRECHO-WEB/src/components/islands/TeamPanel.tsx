import { useEffect, useState } from 'preact/hooks';
import { api } from '../../lib/api';
import { errorMessage, errorStatus } from '../../lib/errors';
import { money } from '../../lib/cart';
import {
  transitions,
  filterInventory,
  filterOrders,
  downloadOrdersCsv,
  type Order,
  type Stock,
} from '../../lib/team';
export default function TeamPanel() {
  const [connected, setConnected] = useState(false);
  const [auth, setAuth] = useState(false),
    [ready, setReady] = useState(false),
    [password, setPassword] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [orders, setOrders] = useState<Order[]>([]),
    [stock, setStock] = useState<Stock[]>([]),
    [filter, setFilter] = useState('todos'),
    [tab, setTab] = useState('pedidos'),
    [query, setQuery] = useState(''),
    [notice, setNotice] = useState(''),
    [confirmCancel, setConfirmCancel] = useState(''),
    [inventoryQuery, setInventoryQuery] = useState(''),
    [inventoryFilter, setInventoryFilter] = useState('all'),
    [paymentFilter, setPaymentFilter] = useState('all');
  async function refresh() {
    const data = await api<{ orders: Order[]; inventory: Stock[] }>(
      '/admin/data',
    );
    setOrders(data.orders);
    setStock(data.inventory);
  }
  async function checkConnection() {
    setReady(false);
    setError('');
    try {
      const s = await api<{ authenticated: boolean }>('/session');
      setConnected(true);
      setAuth(s.authenticated);
      if (s.authenticated) await refresh();
    } catch (e: unknown) {
      setConnected(false);
      setError(errorMessage(e));
    } finally {
      setReady(true);
    }
  }
  useEffect(() => {
    void checkConnection();
  }, []);
  async function action(fn: () => Promise<void>) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await fn();
    } catch (e: unknown) {
      setError(errorMessage(e));
      if (errorStatus(e) === 401) setAuth(false);
    } finally {
      setBusy(false);
    }
  }
  if (!ready) return <p>Cargando acceso privado…</p>;
  if (!connected)
    return (
      <section class="team-login summary-box">
        <h2>Conectemos el panel.</h2>
        <p role="alert" class="error">
          {error}
        </p>
        <p>
          El servicio del equipo necesita estar disponible antes de iniciar
          sesión.
        </p>
        <button class="button full" onClick={() => void checkConnection()}>
          Reintentar conexión ↗
        </button>
      </section>
    );
  if (!auth)
    return (
      <form
        class="team-login summary-box"
        onSubmit={(e) => {
          e.preventDefault();
          action(async () => {
            await api('/login', {
              method: 'POST',
              body: JSON.stringify({ password }),
            });
            setPassword('');
            setAuth(true);
            await refresh();
          });
        }}
      >
        <h2>Hola, equipo.</h2>
        <p>Ingresa con la contraseña de administración.</p>
        <label class="field">
          Contraseña
          <input
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onInput={(e) => setPassword(e.currentTarget.value)}
          />
        </label>
        <button class="button full" disabled={busy}>
          Entrar al panel ↗
        </button>
        <p role="alert" class="error">
          {error}
        </p>
      </form>
    );
  const shown = filterOrders(orders, query, filter, paymentFilter);
  const visibleStock = filterInventory(stock, inventoryQuery, inventoryFilter);
  return (
    <div class="team-panel">
      <div class="team-toolbar">
        <div class="choices">
          <button
            class={`choice ${tab === 'pedidos' ? 'active' : ''}`}
            onClick={() => setTab('pedidos')}
          >
            Pedidos ({orders.length})
          </button>
          <button
            class={`choice ${tab === 'stock' ? 'active' : ''}`}
            onClick={() => setTab('stock')}
          >
            Inventario
          </button>
        </div>
        <button class="choice" disabled={busy} onClick={() => action(refresh)}>
          Actualizar
        </button>
        <button
          class="choice"
          disabled={busy}
          onClick={() =>
            action(async () => {
              await api('/logout', { method: 'POST', body: '{}' });
              setAuth(false);
              setOrders([]);
              setStock([]);
            })
          }
        >
          Cerrar sesión
        </button>
      </div>
      <p role="alert" class="error">
        {error}
      </p>
      <p role="status" class="success">
        {notice}
      </p>
      {tab === 'pedidos' ? (
        <>
          <div class="team-stats">
            <div>
              <strong>
                {orders.filter((o) => o.status === 'nuevo').length}
              </strong>
              <span>Por confirmar</span>
            </div>
            <div>
              <strong>
                {
                  orders.filter((o) =>
                    ['confirmado', 'preparado'].includes(o.status),
                  ).length
                }
              </strong>
              <span>En preparación / retiro</span>
            </div>
            <div>
              <strong>
                {money(
                  orders
                    .filter((o) => o.paid && o.status !== 'cancelado')
                    .reduce((s, o) => s + o.totals.total, 0),
                )}
              </strong>
              <span>Marcados como pagados</span>
            </div>
          </div>
          <div class="team-toolbar">
            <label class="field">
              Buscar pedido o nombre
              <input
                type="search"
                value={query}
                onInput={(e) => setQuery(e.currentTarget.value)}
              />
            </label>
            <label class="field">
              Estado
              <select
                value={filter}
                onChange={(e) => setFilter(e.currentTarget.value)}
              >
                {['todos', ...Object.keys(transitions)].map((v) => (
                  <option value={v}>{v}</option>
                ))}
              </select>
            </label>
          </div>
          <div class="team-toolbar">
            <label class="field">
              Pago
              <select
                value={paymentFilter}
                onChange={(e) => setPaymentFilter(e.currentTarget.value)}
              >
                <option value="all">Todos los pagos</option>
                <option value="paid">Pago marcado</option>
                <option value="unpaid">Pago pendiente</option>
              </select>
            </label>
            <button
              class="choice"
              disabled={busy || !shown.length}
              onClick={() => {
                downloadOrdersCsv(shown);
                setNotice(
                  `Reporte descargado: ${shown.length} pedidos, sin datos de contacto.`,
                );
              }}
            >
              Descargar reporte CSV ↗
            </button>
          </div>
          <p class="checkout-hint">
            Vista de los últimos 500 pedidos. El reporte respeta los filtros e
            incluye importes y estados; no contiene nombres ni direcciones. No
            es un comprobante fiscal.
          </p>
          {shown.length === 0 && (
            <p class="notice">
              No hay pedidos para esta selección. Los pedidos aparecen al
              preparar el resumen en la tienda; WhatsApp y el pago se confirman
              por separado.
            </p>
          )}
          {shown.map((o) => (
            <article class="team-order" key={o.id}>
              <div class="team-toolbar">
                <div>
                  <span class={`status-pill status-${o.status}`}>
                    {o.status}
                  </span>
                  <h3>
                    {o.id} · {o.customer.name}
                  </h3>
                  <small>
                    {new Date(o.created).toLocaleString('es-EC', {
                      timeZone: 'America/Guayaquil',
                    })}
                  </small>
                </div>
                <strong>{money(o.totals.total)}</strong>
              </div>
              <p>
                {o.delivery === 'stand'
                  ? `Retiro en stand${o.customer.phone ? ` · WhatsApp: ${o.customer.phone}` : ''}`
                  : `Domicilio · ${o.customer.phone} · ${o.customer.address} · ${o.customer.reference}`}
              </p>
              <ul>
                {o.items.map((i) => (
                  <li>
                    {i.quantity} × {i.name} {i.variant && `· ${i.variant}`}
                    {i.customText && <p>Frase de la tote: «{i.customText}»</p>}
                    {i.customImageId && (
                      <div class="team-custom-design">
                        <img
                          src={`/api/images/${i.customImageId}`}
                          alt={`Diseño subido para ${o.id}`}
                          class="team-custom-img"
                          loading="lazy"
                        />
                        <a
                          class="text-link"
                          href={`/api/images/${i.customImageId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          download={`${o.id}-${i.customImageId}`}
                        >
                          Ver / descargar diseño ({i.customImageId}) ↗
                        </a>
                      </div>
                    )}
                    <small>
                      {i.pins
                        ?.map(
                          (p) =>
                            ` ${p.quantity} ${p.name}${p.text ? ` «${p.text}»` : ''} (${p.position})`,
                        )
                        .join(' / ')}
                    </small>
                  </li>
                ))}
              </ul>
              <div class="team-toolbar">
                <label>
                  <input
                    type="checkbox"
                    checked={o.paid}
                    disabled={busy}
                    onChange={(e) => {
                      const paid = e.currentTarget.checked;
                      action(async () => {
                        await api('/admin/order', {
                          method: 'PATCH',
                          body: JSON.stringify({ id: o.id, paid }),
                        });
                        await refresh();
                      });
                    }}
                  />{' '}
                  Pago confirmado manualmente
                </label>
                {transitions[o.status].map((status) => (
                  <button
                    class="choice"
                    disabled={busy}
                    onClick={() => {
                      if (status === 'cancelado') {
                        setConfirmCancel(o.id);
                        return;
                      }
                      action(async () => {
                        await api('/admin/order', {
                          method: 'PATCH',
                          body: JSON.stringify({ id: o.id, status }),
                        });
                        await refresh();
                      });
                    }}
                  >
                    {status === 'cancelado'
                      ? 'Cancelar pedido'
                      : `Marcar ${status}`}
                  </button>
                ))}
              </div>
              {confirmCancel === o.id && (
                <div class="notice">
                  <p>
                    Cancelar libera todas las unidades reservadas de este
                    pedido. Si recibió un pago, coordina su devolución por
                    separado.
                  </p>
                  <button
                    class="choice"
                    disabled={busy}
                    onClick={() =>
                      action(async () => {
                        await api('/admin/order', {
                          method: 'PATCH',
                          body: JSON.stringify({
                            id: o.id,
                            status: 'cancelado',
                          }),
                        });
                        setConfirmCancel('');
                        await refresh();
                      })
                    }
                  >
                    Confirmar cancelación
                  </button>{' '}
                  <button class="choice" onClick={() => setConfirmCancel('')}>
                    Volver
                  </button>
                </div>
              )}
            </article>
          ))}
        </>
      ) : (
        <>
          <p class="notice">
            Unidades disponibles para nuevos pedidos. Cada pedido reserva stock;
            cancelarlo lo devuelve. Los packs se cuentan como productos ya
            armados. Antes de abrir ventas, carga las existencias reales de cada
            producto y tela.
          </p>
          <div class="team-stats">
            <div>
              <strong>{stock.filter((s) => s.quantity === 0).length}</strong>
              <span>Sin existencias</span>
            </div>
            <div>
              <strong>
                {stock.filter((s) => s.quantity > 0 && s.quantity <= 3).length}
              </strong>
              <span>Quedan 1–3 unidades</span>
            </div>
            <div>
              <strong>{stock.filter((s) => s.quantity > 3).length}</strong>
              <span>Con más de 3 unidades</span>
            </div>
          </div>
          <div class="team-toolbar">
            <label class="field">
              Buscar producto o tela
              <input
                type="search"
                value={inventoryQuery}
                onInput={(e) => setInventoryQuery(e.currentTarget.value)}
              />
            </label>
            <label class="field">
              Disponibilidad
              <select
                value={inventoryFilter}
                onChange={(e) => setInventoryFilter(e.currentTarget.value)}
              >
                <option value="all">Todo el inventario</option>
                <option value="empty">Agotados</option>
                <option value="low">Pocas unidades (1–3)</option>
                <option value="available">Con existencias</option>
              </select>
            </label>
            <span>{visibleStock.length} referencias</span>
            <button
              type="button"
              class="button"
              disabled={busy}
              onClick={() =>
                action(async () => {
                  await api('/admin/restock', {
                    method: 'POST',
                    body: JSON.stringify({ minimum: 30 }),
                  });
                  await refresh();
                  setNotice(
                    'Stock actualizado: todos los productos tienen al menos 30 unidades.',
                  );
                })
              }
            >
              Subir todo el stock a mín. 30 ↗
            </button>
          </div>
          {!visibleStock.length && (
            <p class="notice">No hay productos para estos filtros.</p>
          )}
          <div class="inventory-grid">
            {visibleStock.map((s) => (
              <form
                class="inventory-card"
                key={`${s.sku}:${s.quantity}`}
                onSubmit={(e) => {
                  e.preventDefault();
                  const quantity = Number(
                    new FormData(e.currentTarget).get('quantity'),
                  );
                  action(async () => {
                    await api('/admin/stock', {
                      method: 'PATCH',
                      body: JSON.stringify({
                        sku: s.sku,
                        quantity,
                        expected: s.quantity,
                      }),
                    });
                    await refresh();
                    setNotice(`Stock actualizado: ${s.name}`);
                  });
                }}
              >
                <h3>{s.name}</h3>
                <p
                  class={`inventory-flag ${s.quantity === 0 ? 'empty' : s.quantity <= 3 ? 'low' : ''}`}
                >
                  {s.quantity === 0
                    ? 'Agotado'
                    : s.quantity <= 3
                      ? 'Pocas unidades'
                      : 'Con existencias'}
                </p>
                <label class="field">
                  Unidades disponibles
                  <input
                    name="quantity"
                    type="number"
                    min="0"
                    max="100000"
                    step="1"
                    required
                    defaultValue={s.quantity}
                  />
                </label>
                <button class="choice" disabled={busy}>
                  Guardar stock
                </button>
              </form>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
