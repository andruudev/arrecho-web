import { useEffect, useState } from 'preact/hooks';
import { totes, pines, storeConfig } from '../../data/store';
import {
  personalizationLimits,
  normalizePhrase,
  phraseError,
} from '../../data/personalization.mjs';
import { useCustomizerMotion } from '../../lib/use-customizer-motion';
import { useStock } from '../../lib/use-stock';
import { checkAvailability } from '../../lib/inventory';
import { whatsappUrl, productInquiry } from '../../lib/whatsapp';
import { money } from '../../lib/cart';
import {
  initialDesign,
  parseDesign,
  designLink,
  type Design,
} from '../../lib/design';
import {
  readSavedDesigns,
  saveDesign,
  removeSavedDesign,
  subscribeSaved,
} from '../../lib/saved';
import {
  addSelectionToCart,
  readCartEdit,
  type CartEdit,
  designPoint,
  itemFromDesign,
  designAnchors as anchors,
} from '../../lib/shopping';
import { pinPresets } from '../../data/presets';
import { arPath } from '../../lib/ar-state';

const zones = [
  'Arriba a la izquierda',
  'Arriba a la derecha',
  'Al centro',
  'Abajo',
];

export default function Customizer() {
  const stock = useStock();
  const [editing, setEditing] = useState<CartEdit | null>(null),
    [editError, setEditError] = useState(false);
  const [checking, setChecking] = useState(false);
  const [share, setShare] = useState(''),
    [design, setDesign] = useState<Design>(initialDesign),
    [status, setStatus] = useState(''),
    [error, setError] = useState(''),
    [favorites, setFavorites] = useState<Design[]>([]),
    [modal, setModal] = useState<'added' | 'error' | null>(null);
  const { tote: id, variant, counts, points } = design;
  const tote = totes.find((t) => t.id === id)!;
  const count = Object.values(counts).reduce((s, n) => s + n, 0);

  useEffect(() => {
    const query = new URLSearchParams(location.search),
      shared = parseDesign(query.get('mix'));
    if (query.has('edit')) {
      const edit = readCartEdit(query.get('edit'));
      if (edit) {
        setEditing(edit);
        setDesign(edit.design);
      } else {
        setEditError(true);
        setError(
          'Esta edición venció o ya fue guardada. Vuelve a tu carrito para abrirla otra vez.',
        );
      }
    } else if (shared) setDesign(shared);
    else {
      const initial = query.get('tote'),
        preset = pinPresets.find((p) => p.id === query.get('preset'));
      setDesign({
        ...initialDesign(),
        ...(totes.some((t) => t.id === initial) ? { tote: initial! } : {}),
        ...(preset ? { counts: { ...preset.counts } } : {}),
      });
      if (query.has('mix'))
        setError(
          'Ese enlace no está completo o corresponde a un color anterior. Aquí tienes la tote beige lista para armar.',
        );
    }
    const refresh = () => setFavorites(readSavedDesigns());
    refresh();
    return subscribeSaved(refresh);
  }, []);

  useEffect(() => {
    if (!modal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModal(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modal]);

  function update(patch: Partial<Design>) {
    setDesign((d) => ({ ...d, ...patch }));
    setStatus('');
    setError('');
    setShare('');
  }

  function point(pin: string, j: number): [number, number] {
    return designPoint(design, pin, j);
  }

  function move(key: string, x: number, y: number) {
    setDesign((d) => ({
      ...d,
      points: {
        ...d.points,
        [key]: [
          Math.round(Math.max(0, Math.min(232, x))),
          Math.round(Math.max(0, Math.min(262, y))),
        ],
      },
    }));
    setShare('');
    setStatus('');
  }

  function validation() {
    if (tote.customizable) {
      const e = phraseError(design.customText);
      if (e) return `Para tu tote: ${e}`;
    }
    for (const p of pines)
      if (p.customizable && counts[p.id]) {
        const e = phraseError(design.pinTexts?.[p.id], 'pin');
        if (e) return `Para tu pin: ${e}`;
      }
    return '';
  }

  const selected = pines
    .filter((p) => counts[p.id] > 0)
    .map((p) => ({
      ...p,
      quantity: counts[p.id],
      ...(p.customizable
        ? { text: normalizePhrase(design.pinTexts?.[p.id]) }
        : {}),
      position: Array.from({ length: counts[p.id] }, (_, j) => {
        const [x, y] = point(p.id, j);
        return `#${j + 1}: ${Math.round((x / 232) * 100)}% horizontal, ${Math.round((y / 262) * 100)}% vertical`;
      }).join('; '),
    }));

  const motionRoot = useCustomizerMotion({
    design: id,
    variant,
    pins: selected
      .flatMap((p) =>
        Array.from({ length: p.quantity }, (_, j) => `${p.id}:${j}`),
      )
      .join('|'),
    combo: count >= storeConfig.comboPins,
  });

  const price =
      tote.price + selected.reduce((s, p) => s + p.price * p.quantity, 0),
    discount = count >= storeConfig.comboPins ? storeConfig.comboDiscount : 0;

  function snapshot() {
    return {
      ...design,
      variant: 'Crudo natural',
      ...(tote.customizable
        ? { customText: normalizePhrase(design.customText) }
        : { customText: undefined }),
      pinTexts: counts['tu-pin']
        ? { 'tu-pin': normalizePhrase(design.pinTexts?.['tu-pin']) }
        : undefined,
    };
  }

  async function add(goToCart = false) {
    if (checking) return false;
    const e = validation();
    if (e) {
      setError(e);
      setModal('error');
      return false;
    }
    const item = itemFromDesign(snapshot());
    setChecking(true);
    try {
      const result = await addSelectionToCart([item], editing || undefined);
      if (result.ok) {
        setStatus(result.message);
        if (editing || goToCart) location.assign('/carrito');
        else setModal('added');
      } else {
        setError(result.message);
        setModal('error');
      }
      return result.ok;
    } finally {
      setChecking(false);
    }
  }

  function save() {
    const e = validation();
    if (e) {
      setError(e);
      setModal('error');
      return;
    }
    if (saveDesign(snapshot())) setStatus('Guardada en Mis favoritas.');
    else {
      setError('No pudimos guardar tu combinación en este navegador.');
      setModal('error');
    }
  }

  async function shareDesign() {
    const e = validation();
    if (e) {
      setError(e);
      setModal('error');
      return;
    }
    const url = designLink(snapshot(), location.origin);
    setShare(url);
    try {
      await navigator.clipboard.writeText(url);
      setStatus('Enlace copiado. Compártelo con quien quieras.');
    } catch {
      setStatus('Tu enlace está listo abajo para copiar.');
    }
  }

  const currentItem = {
    key: 'preview',
    name: `Tote ${tote.name}`,
    price,
    quantity: 1,
    toteId: id,
    variant,
    pins: selected,
  };
  const unavailable = stock.rows
    ? checkAvailability([currentItem], stock.rows).shortages
    : [];
  const selectedStock = stock.rows?.find(
    (s) => s.sku === `${id}:Crudo natural`,
  )?.quantity;
  const inquiry = whatsappUrl(productInquiry(tote));
  const phrase = tote.customizable
    ? normalizePhrase(design.customText) || 'A tu\nmanera'
    : tote.phrase;

  if (editError)
    return (
      <div class="notice">
        <p role="alert">{error}</p>
        <a class="button" href="/carrito">
          Volver al carrito ↗
        </a>
      </div>
    );

  return (
    <>
      {editing && (
        <div class="edit-banner">
          <div>
            <strong>Editando diseño del carrito.</strong>
            <p>
              Estás ajustando {editing.quantity}{' '}
              {editing.quantity === 1 ? 'tote' : 'totes'}. Al guardar se
              actualizará en tu carrito.
            </p>
          </div>
          <a class="text-link" href="/carrito">
            Volver sin guardar ↗
          </a>
        </div>
      )}
      <div class="builder" ref={motionRoot}>
        <aside class="preview-area">
          <div class="preview-card">
            <div class="preview-caption">
              <span>VISTA PREVIA EN VIVO</span>
              <span>Tela beige (crudo natural)</span>
            </div>
            <div
              class="preview"
              aria-label={`Vista previa de ${tote.name}, tela beige, ${count} pines`}
            >
              <div class="bag-shape">
                <div
                  class={`bag-print ${tote.customizable ? 'custom-print' : ''}`}
                  style={{
                    background: tote.color,
                    '--phrase-size':
                      phrase.length > 30 ? 6.3 : phrase.length > 16 ? 8 : 11,
                    '--phrase-fallback':
                      phrase.length > 30
                        ? '17px'
                        : phrase.length > 16
                          ? '22px'
                          : '30px',
                  }}
                >
                  {phrase}
                </div>
                {selected.flatMap((p) =>
                  Array.from({ length: p.quantity }, (_, j) => {
                    const key = `${p.id}:${j}`,
                      [x, y] = point(p.id, j),
                      label = p.customizable ? p.text || 'TU VOZ' : p.symbol;
                    return (
                      <button
                        key={key}
                        data-pin-key={key}
                        type="button"
                        class={`preview-pin draggable-pin ${label.length > 2 ? 'text-pin' : ''}`}
                        aria-label={`Mover ${p.name} ${j + 1}. Usa las flechas del teclado.`}
                        style={{
                          left: `${(x / 270) * 100}%`,
                          top: `${(y / 300) * 100}%`,
                        }}
                        onPointerDown={(e) => {
                          e.preventDefault();
                          e.currentTarget.focus();
                          e.currentTarget.setPointerCapture(e.pointerId);
                        }}
                        onPointerMove={(e) => {
                          if (!e.currentTarget.hasPointerCapture(e.pointerId))
                            return;
                          const rect =
                            e.currentTarget.parentElement!.getBoundingClientRect();
                          move(
                            key,
                            ((e.clientX - rect.left) * 270) / rect.width - 19,
                            ((e.clientY - rect.top) * 300) / rect.height - 19,
                          );
                        }}
                        onPointerUp={(e) => {
                          if (e.currentTarget.hasPointerCapture(e.pointerId))
                            e.currentTarget.releasePointerCapture(e.pointerId);
                        }}
                        onKeyDown={(e) => {
                          const delta: Record<string, [number, number]> = {
                            ArrowLeft: [-5, 0],
                            ArrowRight: [5, 0],
                            ArrowUp: [0, -5],
                            ArrowDown: [0, 5],
                          };
                          if (delta[e.key]) {
                            e.preventDefault();
                            move(key, x + delta[e.key][0], y + delta[e.key][1]);
                          }
                        }}
                      >
                        {label}
                      </button>
                    );
                  }),
                )}
              </div>
            </div>
            <div class="preview-bottom">
              <span>Total actual: {money(price - discount)}</span>
              <span>
                {count} {count === 1 ? 'pin' : 'pines'} ✳
              </span>
            </div>
          </div>
          <p class="checkout-hint">
            Arrastra los pines sobre la bolsa para ubicarlos. Vista ilustrativa.
          </p>
          <div class="preview-actions">
            <button class="choice" type="button" onClick={save}>
              ♡ Guardar diseño
            </button>
            <button class="choice" type="button" onClick={shareDesign}>
              Compartir enlace ↗
            </button>
          </div>
          {!validation() && (
            <a class="text-link preview-ar-link" href={arPath(snapshot())}>
              Probar en mi celular (vista digital) ↗
            </a>
          )}
          {share && (
            <label class="field">
              Enlace para compartir
              <input
                readOnly
                value={share}
                onFocus={(e) => e.currentTarget.select()}
              />
            </label>
          )}
          <div class="builder-feedback">
            <p class="error">{error}</p>
            <p class="success">{status}</p>
          </div>
        </aside>

        <div class="builder-controls" aria-busy={checking}>
          <fieldset class="builder-control-fields" disabled={checking}>
            <section class="control-block">
              <div class="control-heading">
                <span>01</span>
                <div>
                  <h2>Elige la frase de tu tote ($12)</h2>
                  <p>Selecciona un diseño listo o escribe tu propia frase.</p>
                </div>
              </div>
              <div class="builder-select-row">
                <label class="field builder-select-field">
                  Diseño o frase
                  <select
                    aria-label="Elige el diseño o frase de tu tote"
                    value={id}
                    onChange={(e) => update({ tote: e.currentTarget.value })}
                  >
                    {totes.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.customizable
                          ? '✎ Escribir mi propia frase ($12)'
                          : `${t.name} — ${t.description}`}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  class={`choice builder-custom-btn ${tote.customizable ? 'active' : ''}`}
                  onClick={() => update({ tote: 'tu-frase' })}
                >
                  ✎ Tu propia frase
                </button>
              </div>
              <details class="compact-accordion">
                <summary>Ver todos los diseños en botones rápidos</summary>
                <div class="expression-grid">
                  {totes
                    .filter((t) => !t.customizable)
                    .map((t) => (
                      <button
                        type="button"
                        key={t.id}
                        class={`expression-choice ${id === t.id ? 'active' : ''}`}
                        aria-pressed={id === t.id}
                        onClick={() => update({ tote: t.id })}
                      >
                        <span
                          class="expression-dot"
                          style={{ background: t.color }}
                        />
                        {t.name}
                        <span class="choice-check" aria-hidden="true">
                          {id === t.id ? '✓' : '↗'}
                        </span>
                      </button>
                    ))}
                </div>
              </details>
              {tote.customizable && (
                <div class="phrase-editor">
                  <label class="field">
                    Escribe la frase de tu tote
                    <textarea
                      rows={2}
                      maxLength={personalizationLimits.tote}
                      value={design.customText || ''}
                      placeholder="Ej.: De aquí, con cariño y carácter"
                      onInput={(e) =>
                        update({ customText: e.currentTarget.value })
                      }
                      aria-describedby="tote-phrase-hint"
                    />
                  </label>
                  <div id="tote-phrase-hint" class="input-meta">
                    <span>
                      Hasta {personalizationLimits.tote} caracteres. Confirmamos
                      el arte contigo por WhatsApp.
                    </span>
                    <span>
                      {(design.customText || '').length}/
                      {personalizationLimits.tote}
                    </span>
                  </div>
                </div>
              )}
            </section>

            <section class="control-block">
              <div class="control-heading">
                <span>02</span>
                <div>
                  <h2>Color de tela</h2>
                  <p>Tela reutilizable única en beige natural.</p>
                </div>
              </div>
              <div class="fabric-single-card">
                <div class="fabric-choice active">
                  <span class="fabric-swatch" aria-hidden="true" />
                  <span>Beige (crudo natural)</span>
                  <span class="fabric-availability">
                    {selectedStock === undefined
                      ? stock.status === 'error'
                        ? 'Por confirmar'
                        : 'Consultando…'
                      : selectedStock === 0
                        ? 'Agotado'
                        : `${selectedStock} disponibles`}
                  </span>
                </div>
              </div>
            </section>

            <section class="control-block">
              <div class="control-heading">
                <span>03</span>
                <div>
                  <h2>Agrega pines reciclados ($2 c/u)</h2>
                  <p>
                    Opcional. Con 3 o más pines ahorras{' '}
                    {money(storeConfig.comboDiscount)} automático.
                  </p>
                </div>
              </div>
              <div class="preset-quick-bar">
                <div class="preset-quick-head">
                  <strong>Armado rápido (Combo 3 pines = $17):</strong>
                  {count > 0 && (
                    <button
                      type="button"
                      class="stock-retry"
                      onClick={() =>
                        update({ counts: {}, points: {}, pinTexts: {} })
                      }
                    >
                      Quitar todos los pines
                    </button>
                  )}
                </div>
                <div class="preset-grid">
                  {pinPresets.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      class="preset-choice"
                      onClick={() =>
                        update({
                          counts: { ...p.counts },
                          points: {},
                          pinTexts: {},
                        })
                      }
                    >
                      <span aria-hidden="true">{p.symbol}</span>
                      <strong>{p.name}</strong>
                      <small>{p.description}</small>
                    </button>
                  ))}
                </div>
              </div>

              <details
                class="compact-accordion pins-accordion"
                open={count > 0}
              >
                <summary>
                  Elegir pines uno por uno ({count}{' '}
                  {count === 1 ? 'elegido' : 'elegidos'})
                </summary>
                <div class="pin-options">
                  {pines.map((p) => (
                    <article
                      key={p.id}
                      class={`pin-option ${counts[p.id] ? 'selected' : ''}`}
                    >
                      <div class="pin-option-top">
                        <span
                          class={`pin-symbol ${p.symbol.length > 2 ? 'pin-word' : ''}`}
                        >
                          {p.symbol}
                        </span>
                        <div>
                          <h3>{p.name}</h3>
                          <p>{p.description}</p>
                        </div>
                        <span class="pin-price">
                          {money(p.price)}
                          {stock.rows?.find((s) => s.sku === p.id)?.quantity ===
                            0 && <small class="pin-soldout">Agotado</small>}
                        </span>
                      </div>
                      {p.customizable && (
                        <label class="field pin-phrase-field">
                          Frase del pin
                          <input
                            maxLength={personalizationLimits.pin}
                            placeholder="Ej.: Full amor"
                            value={design.pinTexts?.[p.id] || ''}
                            onInput={(e) =>
                              update({
                                pinTexts: {
                                  ...design.pinTexts,
                                  [p.id]: e.currentTarget.value,
                                },
                              })
                            }
                            aria-describedby="pin-phrase-hint"
                          />
                          <small id="pin-phrase-hint">
                            Máximo {personalizationLimits.pin} caracteres.
                          </small>
                        </label>
                      )}
                      <div class="pin-option-bottom">
                        {!!counts[p.id] ? (
                          <label class="pin-zone">
                            <span class="sr-only">
                              Colocar {p.name} en zona
                            </span>
                            <select
                              aria-label={`Colocar ${p.name} en zona`}
                              value=""
                              onChange={(e) => {
                                if (e.currentTarget.value === '') return;
                                const [x, y] =
                                    anchors[Number(e.currentTarget.value)],
                                  next = { ...points };
                                for (let j = 0; j < counts[p.id]; j++)
                                  next[`${p.id}:${j}`] = [
                                    Math.min(232, x + (j % 2) * 14),
                                    Math.min(262, y + Math.floor(j / 2) * 16),
                                  ];
                                update({ points: next });
                              }}
                            >
                              <option value="">Mover a zona…</option>
                              {zones.map((z, i) => (
                                <option value={i}>{z}</option>
                              ))}
                            </select>
                          </label>
                        ) : (
                          <span class="pin-optional">Toca + para sumar</span>
                        )}
                        <div class="quantity">
                          <button
                            type="button"
                            aria-label={`Quitar ${p.name}`}
                            disabled={!counts[p.id]}
                            onClick={() =>
                              update({
                                counts: {
                                  ...counts,
                                  [p.id]: Math.max(0, (counts[p.id] || 0) - 1),
                                },
                              })
                            }
                          >
                            −
                          </button>
                          <span aria-live="polite">{counts[p.id] || 0}</span>
                          <button
                            type="button"
                            aria-label={`Añadir ${p.name}`}
                            disabled={
                              counts[p.id] >= 5 ||
                              count >= personalizationLimits.maxPins ||
                              (stock.rows?.find((s) => s.sku === p.id)
                                ?.quantity !== undefined &&
                                (counts[p.id] || 0) >=
                                  stock.rows!.find((s) => s.sku === p.id)!
                                    .quantity)
                            }
                            onClick={() =>
                              update({
                                counts: {
                                  ...counts,
                                  [p.id]: (counts[p.id] || 0) + 1,
                                },
                              })
                            }
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </details>

              <div class="progress">
                <div class="combo-heading">
                  <strong>
                    {count >= storeConfig.comboPins
                      ? '¡Combo activado!'
                      : 'Progreso del combo (3 pines = -$1)'}
                  </strong>
                  <span>
                    {Math.min(count, storeConfig.comboPins)}/
                    {storeConfig.comboPins}
                  </span>
                </div>
                <progress
                  value={Math.min(count, storeConfig.comboPins)}
                  max={storeConfig.comboPins}
                />
                <p>
                  {count >= storeConfig.comboPins
                    ? `Ahorras ${money(discount)} en esta tote.`
                    : `Agrega ${storeConfig.comboPins - count} ${storeConfig.comboPins - count === 1 ? 'pin' : 'pines'} más para ahorrar ${money(storeConfig.comboDiscount)}.`}
                </p>
              </div>
            </section>

            <section class="builder-purchase">
              <div class="price-row">
                <div>
                  <small>RESUMEN DE TU DISEÑO</small>
                  <span>
                    Tote beige ({tote.name}) + {count}{' '}
                    {count === 1 ? 'pin' : 'pines'}
                  </span>
                </div>
                <strong>{money(price - discount)}</strong>
              </div>
              <div class="availability-notice" aria-live="polite">
                {unavailable.length > 0 && (
                  <p>
                    Sin stock disponible por ahora:{' '}
                    {unavailable.map((s) => s.name).join(', ')}.
                  </p>
                )}
              </div>
              <div class="builder-cta-stack">
                <button
                  type="button"
                  class="button full"
                  disabled={checking || unavailable.length > 0}
                  onClick={() => void add(false)}
                >
                  {checking
                    ? 'Comprobando stock…'
                    : editing
                      ? 'Guardar cambios en el carrito'
                      : 'Agregar al carrito'}{' '}
                  <span>{editing ? '✓' : '+'}</span>
                </button>
                {!editing && (
                  <button
                    type="button"
                    class="button button-whatsapp full buy-now"
                    disabled={checking || unavailable.length > 0}
                    onClick={() => void add(true)}
                  >
                    Comprar ahora (ir al carrito) <span>→</span>
                  </button>
                )}
              </div>
              {inquiry && unavailable.length > 0 && (
                <a
                  class="whatsapp-link product-whatsapp"
                  href={inquiry}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Consultar disponibilidad por WhatsApp ↗
                </a>
              )}
              <p class="checkout-hint">
                <strong>¿Qué pasa al agregar?</strong> Tu diseño se guarda en el
                carrito sin enviarse todavía. En el carrito ingresas tu nombre,
                confirmas el pedido y lo envías por WhatsApp.
              </p>
            </section>
          </fieldset>
        </div>
      </div>

      {favorites.length > 0 && (
        <section class="saved-designs">
          <p class="eyebrow">TUS DISEÑOS GUARDADOS</p>
          <h2>Tus favoritas en este navegador.</h2>
          <p>
            Cárgalas en un clic para seguir editando.{' '}
            <a class="text-link" href="/favoritas">
              Ver todas en Favoritas ↗
            </a>
          </p>
          <div class="inventory-grid">
            {favorites.map((f, idx) => (
              <article class="inventory-card" key={idx}>
                <h3>{totes.find((t) => t.id === f.tote)?.name}</h3>
                {f.customText && <blockquote>«{f.customText}»</blockquote>}
                <p>
                  Beige · {Object.values(f.counts).reduce((s, n) => s + n, 0)}{' '}
                  pines
                </p>
                <div class="choices">
                  <button
                    type="button"
                    class="choice"
                    onClick={() => {
                      setDesign(f);
                      setShare('');
                      setError('');
                      setStatus('Diseño cargado en la vista previa.');
                      window.scrollTo({
                        top: 0,
                        behavior: matchMedia('(prefers-reduced-motion: reduce)')
                          .matches
                          ? 'instant'
                          : 'smooth',
                      });
                    }}
                  >
                    Usar diseño
                  </button>
                  <button
                    type="button"
                    class="choice"
                    onClick={() => {
                      if (!removeSavedDesign(f))
                        setError('No pudimos quitar esa combinación.');
                    }}
                  >
                    Quitar
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {modal === 'added' && (
        <div
          class="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="customizer-added-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModal(null);
          }}
        >
          <div class="modal-card">
            <span class="modal-badge success-badge" aria-hidden="true">
              ✓
            </span>
            <h2 id="customizer-added-title">¡Agregado al carrito!</h2>
            <p class="modal-summary">
              <strong>Tote {tote.name} (Beige)</strong> · {count}{' '}
              {count === 1 ? 'pin' : 'pines'} ·{' '}
              <strong>{money(price - discount)}</strong>
            </p>
            <p class="modal-note">
              Tu pedido <strong>aún no se ha enviado</strong>. Para reservar tus
              unidades y coordinar pago/entrega, ve al carrito y confírmalo.
            </p>
            <div class="modal-actions">
              <a class="button full" href="/carrito">
                Ir al carrito y finalizar <span>→</span>
              </a>
              <button
                type="button"
                class="choice full"
                onClick={() => setModal(null)}
              >
                Seguir armando o comprando
              </button>
            </div>
          </div>
        </div>
      )}

      {modal === 'error' && (
        <div
          class="modal-backdrop"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="customizer-error-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModal(null);
          }}
        >
          <div class="modal-card modal-error">
            <span class="modal-badge error-badge" aria-hidden="true">
              !
            </span>
            <h2 id="customizer-error-title">Revisa antes de continuar</h2>
            <p class="modal-note">{error}</p>
            <div class="modal-actions">
              <button
                type="button"
                class="button full"
                onClick={() => setModal(null)}
              >
                Entendido, corregir
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
