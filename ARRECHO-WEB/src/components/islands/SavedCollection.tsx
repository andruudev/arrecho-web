import { useEffect, useState } from 'preact/hooks';
import { totes, extras } from '../../data/store';
import { money, quote, type CartItem } from '../../lib/cart';
import { type Design } from '../../lib/design';
import {
  readSavedProducts,
  readSavedDesigns,
  removeSavedDesign,
  subscribeSaved,
  designKey,
} from '../../lib/saved';
import {
  readLastMix,
  forgetLastMix,
  itemFromDesign,
  addSelectionToCart,
} from '../../lib/shopping';
import SaveProduct from './SaveProduct';
import QuickAdd from './QuickAdd';

function Miniature({ design, id }: { design?: Design; id?: string }) {
  const tote = totes.find((t) => t.id === (design?.tote || id)),
    extra = extras.find((p) => p.id === id);
  return (
    <div
      class={`saved-art ${design?.variant === 'Negro' ? 'black' : ''}`}
      aria-hidden="true"
    >
      {tote ? (
        <div class="saved-tote">
          <span style={{ background: tote.color }}>
            {design?.customText || tote.phrase}
          </span>
          {design &&
            Object.values(design.counts).reduce((n, q) => n + q, 0) > 0 && (
              <b>✳</b>
            )}
        </div>
      ) : (
        <span class="saved-extra">{extra?.symbol}</span>
      )}
    </div>
  );
}
export default function SavedCollection() {
  const [ids, setIds] = useState<string[]>([]),
    [designs, setDesigns] = useState<Design[]>([]),
    [last, setLast] = useState<CartItem[]>([]),
    [ready, setReady] = useState(false),
    [tab, setTab] = useState('designs'),
    [busy, setBusy] = useState(''),
    [feedback, setFeedback] = useState({ ok: true, message: '' });
  useEffect(() => {
    const update = () => {
      setIds(readSavedProducts());
      setDesigns(readSavedDesigns());
      setLast(readLastMix());
    };
    update();
    setReady(true);
    return subscribeSaved(update);
  }, []);
  async function add(items: CartItem[], key: string) {
    if (busy) return;
    setBusy(key);
    setFeedback({ ok: true, message: '' });
    const result = await addSelectionToCart(items);
    setFeedback(result);
    setBusy('');
  }
  function remove(d: Design) {
    setFeedback(
      removeSavedDesign(d)
        ? { ok: true, message: 'Mezcla quitada de tus favoritas.' }
        : { ok: false, message: 'No pudimos quitar esa mezcla.' },
    );
  }
  if (!ready) return <p role="status">Buscando tus favoritas…</p>;
  return (
    <div class="saved-collection">
      <div class="saved-toolbar" role="group" aria-label="Ver favoritas">
        <button
          class={tab === 'designs' ? 'active' : ''}
          aria-pressed={tab === 'designs'}
          onClick={() => setTab('designs')}
        >
          Mis mezclas <span>{designs.length}</span>
        </button>
        <button
          class={tab === 'products' ? 'active' : ''}
          aria-pressed={tab === 'products'}
          onClick={() => setTab('products')}
        >
          Mis antojos <span>{ids.length}</span>
        </button>
        <a class="text-link" href="/armar-tote">
          Crear otra mezcla ↗
        </a>
      </div>
      <div
        class={`saved-feedback ${feedback.message ? 'has-message' : ''}`}
        role={feedback.ok ? 'status' : 'alert'}
      >
        {feedback.message && (
          <>
            <p class={feedback.ok ? 'success' : 'error'}>
              {feedback.message}{' '}
              {feedback.ok && feedback.message.includes('bolsa') && (
                <a class="text-link" href="/carrito">
                  Ver mi bolsa →
                </a>
              )}
            </p>
            <button
              type="button"
              aria-label="Cerrar aviso"
              onClick={() => setFeedback({ ok: true, message: '' })}
            >
              ×
            </button>
          </>
        )}
      </div>
      {tab === 'designs' &&
        (designs.length ? (
          <div class="saved-grid">
            {designs.map((d) => {
              const item = itemFromDesign(d),
                count = Object.values(d.counts).reduce((n, q) => n + q, 0),
                key = designKey(d);
              return (
                <article class="saved-card" key={key}>
                  <Miniature design={d} />
                  <div class="saved-card-body">
                    <p class="eyebrow">ARMADA POR TI</p>
                    <h2>{totes.find((t) => t.id === d.tote)?.name}</h2>
                    {d.customText && <blockquote>«{d.customText}»</blockquote>}
                    <p>
                      {d.variant} · {count} {count === 1 ? 'pin' : 'pines'}
                    </p>
                    <div class="saved-price">
                      <strong>{money(quote([item]).total)}</strong>
                      <span>
                        {quote([item]).discount > 0
                          ? 'Combo incluido'
                          : 'Precio actual'}
                      </span>
                    </div>
                    <button
                      class="button full"
                      disabled={!!busy}
                      onClick={() => void add([item], key)}
                    >
                      {busy === key ? 'Comprobando…' : 'La quiero en mi bolsa'}
                      <span>↗</span>
                    </button>
                    <div class="saved-card-actions">
                      <a
                        class="text-link"
                        href={`/armar-tote?${new URLSearchParams({ mix: JSON.stringify(d) })}`}
                      >
                        Editar mezcla ↗
                      </a>
                      <button
                        class="remove"
                        disabled={!!busy}
                        aria-label={`Quitar mezcla ${item.name} de favoritas`}
                        onClick={() => remove(d)}
                      >
                        Quitar
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div class="saved-empty">
            <span aria-hidden="true">✳</span>
            <h2>
              Tu próxima favorita
              <br />
              la armas tú.
            </h2>
            <p>
              Elige la frase, acomoda tus pines y toca «Guardar mi mezcla». Aquí
              te estará esperando para otro plan.
            </p>
            <a class="button" href="/armar-tote">
              Armar mi primera mezcla ↗
            </a>
          </div>
        ))}
      {tab === 'products' &&
        (ids.length ? (
          <div class="saved-grid">
            {ids.map((id) => {
              const tote = totes.find((t) => t.id === id),
                product = tote || extras.find((p) => p.id === id)!;
              return (
                <article class="saved-card" key={id}>
                  <a
                    href={`/producto/${id}`}
                    aria-label={`Ver ${product.name}`}
                  >
                    <Miniature id={id} />
                  </a>
                  <div class="saved-card-body">
                    <div class="saved-product-heading">
                      <h2>{product.name}</h2>
                      <SaveProduct id={id} name={product.name} />
                    </div>
                    <p>{product.description}</p>
                    <div class="saved-price">
                      <strong>{money(product.price)}</strong>
                      <span>{tote ? 'Precio base' : 'Precio actual'}</span>
                    </div>
                    {tote ? (
                      <a class="button full" href={`/armar-tote?tote=${id}`}>
                        Ponerle mi toque ↗
                      </a>
                    ) : (
                      <QuickAdd product={extras.find((p) => p.id === id)!} />
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div class="saved-empty">
            <span aria-hidden="true">♡</span>
            <h2>
              ¿Te hizo ojitos?
              <br />
              Guárdalo aquí.
            </h2>
            <p>
              Toca el corazón de tus productos favoritos y vuelve cuando
              quieras. No necesitas crear una cuenta.
            </p>
            <a class="button" href="/catalogo">
              Ir a antojarme ↗
            </a>
          </div>
        ))}
      {last.length > 0 && (
        <section class="repeat-mix">
          <div>
            <p class="eyebrow">LOS BUENOS PLANES SE REPITEN</p>
            <h2>
              ¿Otra vuelta a<br />
              tu última mezcla?
            </h2>
            <p>
              Guardamos solo los productos, sin tus datos de entrega. Al
              añadirlos revisamos el stock; los precios y promociones son los de
              hoy.
            </p>
            <button
              class="stock-retry"
              onClick={() => {
                if (forgetLastMix()) {
                  setLast([]);
                  setFeedback({
                    ok: true,
                    message: 'Última mezcla quitada de este navegador.',
                  });
                } else
                  setFeedback({
                    ok: false,
                    message: 'No pudimos quitar la última mezcla.',
                  });
              }}
            >
              Olvidar esta mezcla
            </button>
          </div>
          <div>
            <ul>
              {last.map((item, i) => (
                <li key={i}>
                  <strong>
                    {item.quantity} × {item.name}
                  </strong>
                  <span>
                    {item.variant}
                    {item.customText ? ` · «${item.customText}»` : ''}
                    {item.pins?.length
                      ? ` · ${item.pins.reduce((n, p) => n + p.quantity, 0)} pines`
                      : ''}
                  </span>
                </li>
              ))}
            </ul>
            <div class="saved-price">
              <strong>{money(quote(last).total)}</strong>
              <span>Con retiro · sin cupón</span>
            </div>
            <button
              class="button full"
              disabled={!!busy}
              onClick={() => void add(last, 'last')}
            >
              {busy === 'last' ? 'Comprobando…' : 'Volver a poner en mi bolsa'}
              <span>↗</span>
            </button>
          </div>
        </section>
      )}
      <p class="saved-privacy">
        Hasta 8 mezclas y 24 productos guardados en este navegador. No se
        sincronizan entre dispositivos. Guardarlos no reserva stock.
      </p>
    </div>
  );
}
