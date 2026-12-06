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
    [favorites, setFavorites] = useState<Design[]>([]);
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
          'Esta edición venció o ya fue guardada. Vuelve a tu bolsa para abrirla otra vez.',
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
          'Ese enlace no está completo. Puedes armar una nueva combinación aquí.',
        );
    }
    const refresh = () => setFavorites(readSavedDesigns());
    refresh();
    return subscribeSaved(refresh);
  }, []);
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
      ...(tote.customizable
        ? { customText: normalizePhrase(design.customText) }
        : { customText: undefined }),
      pinTexts: counts['tu-pin']
        ? { 'tu-pin': normalizePhrase(design.pinTexts?.['tu-pin']) }
        : undefined,
    };
  }
  async function add() {
    if (checking) return false;
    const e = validation();
    setError(e);
    if (e) return false;
    const item = itemFromDesign(snapshot());
    setChecking(true);
    try {
      const result = await addSelectionToCart([item], editing || undefined);
      if (result.ok) {
        setStatus(result.message);
        if (editing) location.assign('/carrito');
      } else setError(result.message);
      return result.ok;
    } finally {
      setChecking(false);
    }
  }
  function save() {
    const e = validation();
    setError(e);
    if (e) return;
    if (saveDesign(snapshot()))
      setStatus('Guardada. Encuéntrala también en Mis favoritas.');
    else setError('No pudimos guardar tu combinación en este navegador.');
  }
  async function shareDesign() {
    const e = validation();
    setError(e);
    if (e) return;
    const url = designLink(snapshot(), location.origin);
    setShare(url);
    try {
      await navigator.clipboard.writeText(url);
      setStatus('Enlace copiado. Mándaselo a tu persona favorita.');
    } catch {
      setStatus('Tu enlace está listo. Cópialo desde el campo de abajo.');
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
    (s) => s.sku === `${id}:${variant}`,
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
          Volver a mi bolsa ↗
        </a>
      </div>
    );
  return (
    <>
      {editing && (
        <div class="edit-banner">
          <div>
            <strong>Una vuelta más a tu mezcla.</strong>
            <p>
              Estás editando {editing.quantity}{' '}
              {editing.quantity === 1 ? 'tote' : 'totes'}. Guardar reemplaza
              este diseño en tu bolsa.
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
              <span>ASÍ VA QUEDANDO</span>
              <span>
                {variant === 'Negro' ? 'Tela negra' : 'Crudo natural'}
              </span>
            </div>
            <div
              class="preview"
              aria-label={`Vista previa de ${tote.name}, ${variant}, ${count} pines`}
            >
              <div class={`bag-shape ${variant === 'Negro' ? 'black' : ''}`}>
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
              <span>Tu tote. Cero copias de ti.</span>
              <span>
                {count} {count === 1 ? 'pin' : 'pines'} ✳
              </span>
            </div>
          </div>
          <p class="checkout-hint">
            Mueve los pines con el dedo, el mouse o las flechas del teclado. La
            imagen es una vista ilustrativa.
          </p>
          <div class="preview-actions">
            <button class="choice" onClick={save}>
              ♡ Guardar mi mezcla
            </button>
            <button class="choice" onClick={shareDesign}>
              Compartir diseño ↗
            </button>
          </div>
          {!validation() && (
            <a class="text-link preview-ar-link" href={arPath(snapshot())}>
              Probar mi mezcla en la vista digital ↗
            </a>
          )}
          {share && (
            <label class="field">
              Tu enlace para compartir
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
            <section class="control-block preset-block">
              <p class="eyebrow">¿UN EMPUJONCITO PARA EMPEZAR?</p>
              <h2>Elige la vibra. Dale tu vuelta.</h2>
              <p class="checkout-hint">
                Tres pines que se llevan bacán. Después puedes mover, quitar o
                cambiar lo que quieras.
              </p>
              <div class="preset-grid">
                {pinPresets.map((p) => (
                  <button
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
                    {stock.rows &&
                      Object.entries(p.counts).some(
                        ([id, n]) =>
                          (stock.rows?.find((s) => s.sku === id)?.quantity ??
                            Infinity) < n,
                      ) && (
                        <small class="preset-stock">
                          Algunos pines sin stock
                        </small>
                      )}
                  </button>
                ))}
              </div>
            </section>
            <section class="control-block">
              <div class="control-heading">
                <span>01</span>
                <div>
                  <h2>¿Cuál va contigo?</h2>
                  <p>Una expresión de aquí o una frase bien tuya.</p>
                </div>
              </div>
              <div class="expression-grid">
                {totes
                  .filter((t) => !t.customizable)
                  .map((t) => (
                    <button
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
              <button
                class={`custom-choice ${tote.customizable ? 'active' : ''}`}
                aria-pressed={!!tote.customizable}
                onClick={() => update({ tote: 'tu-frase' })}
              >
                <span>✎</span>
                <div>
                  <strong>Mejor, con mi propia frase</strong>
                  <small>Tu chiste interno también merece salir de casa.</small>
                </div>
                <span aria-hidden="true">↗</span>
              </button>
              {tote.customizable && (
                <div class="phrase-editor">
                  <label class="field">
                    La frase de tu tote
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
                      Hasta {personalizationLimits.tote} caracteres. El arte
                      final lo confirmamos contigo.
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
                  <h2>Elige tu tela</h2>
                  <p>La misma actitud. Dos formas de llevarla.</p>
                </div>
              </div>
              <div class="fabric-options">
                {['Crudo natural', 'Negro'].map((v) => (
                  <button
                    class={`fabric-choice ${variant === v ? 'active' : ''}`}
                    aria-pressed={variant === v}
                    onClick={() => update({ variant: v })}
                  >
                    <span
                      class={`fabric-swatch ${v === 'Negro' ? 'black' : ''}`}
                    />
                    {v}
                    <span class="fabric-availability">
                      {stock.rows?.find((s) => s.sku === `${id}:${v}`)
                        ?.quantity === 0
                        ? 'Agotado'
                        : variant === v
                          ? '✓'
                          : ''}
                    </span>
                  </button>
                ))}
              </div>
              <p class="checkout-hint" aria-live="polite">
                {selectedStock === undefined
                  ? stock.rows
                    ? 'Disponibilidad por confirmar. Puedes consultar este diseño por WhatsApp.'
                    : stock.status === 'error'
                      ? 'No pudimos consultar stock. Puedes guardar tu diseño o preguntar por WhatsApp.'
                      : 'Comprobando disponibilidad de esta tela…'
                  : selectedStock === 0
                    ? 'Esta tela se agotó para este diseño. Prueba otro color o guarda tu mezcla para después.'
                    : `${selectedStock} disponibles en ${variant.toLowerCase()}. El stock se confirma al reservar.`}
              </p>
            </section>
            <section class="control-block">
              <div class="control-heading">
                <span>03</span>
                <div>
                  <h2>El toque está en los pines</h2>
                  <p>
                    Tapas con nueva vida. Desde {money(pines[0].price)} cada
                    una.
                  </p>
                </div>
              </div>
              <div class="pin-options">
                {pines.map((p) => (
                  <article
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
                        La frase de tu pin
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
                          Máximo {personalizationLimits.pin} caracteres. Las
                          unidades de este pin llevan la misma frase.
                        </small>
                      </label>
                    )}
                    <div class="pin-option-bottom">
                      {!!counts[p.id] ? (
                        <label class="pin-zone">
                          <span class="sr-only">Colocar {p.name} en zona</span>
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
                            <option value="">Ubicar en la tote</option>
                            {zones.map((z, i) => (
                              <option value={i}>{z}</option>
                            ))}
                          </select>
                        </label>
                      ) : (
                        <span class="pin-optional">
                          {p.customizable
                            ? 'Escríbelo y súmalo a tu tote'
                            : 'Combínalo como quieras'}
                        </span>
                      )}
                      <div class="quantity">
                        <button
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
              <p class="checkout-hint">
                Hasta {personalizationLimits.maxPins} pines por tote, máximo 5
                de cada diseño.
              </p>
              <div class="progress">
                <div class="combo-heading">
                  <strong>
                    {count >= storeConfig.comboPins
                      ? '¡Ese combo está bacán!'
                      : 'Tres pines hacen buena compañía.'}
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
                    ? `Ya tienes ${money(discount)} de descuento.`
                    : `Suma ${storeConfig.comboPins - count} ${storeConfig.comboPins - count === 1 ? 'pin' : 'pines'} más y ahorra ${money(storeConfig.comboDiscount)}.`}
                </p>
              </div>
            </section>
            <section class="builder-purchase">
              <div class="price-row">
                <div>
                  <small>TU MEZCLA, LISTA PARA EL PLAN</small>
                  <span>
                    {count} {count === 1 ? 'pin' : 'pines'} + tu tote
                  </span>
                </div>
                <strong>{money(price - discount)}</strong>
              </div>
              <div class="availability-notice" aria-live="polite">
                {unavailable.length > 0 && (
                  <p>
                    Por ahora no tenemos:{' '}
                    {unavailable.map((s) => s.name).join(', ')}. Prueba otra
                    combinación; puedes guardar esta para después.
                  </p>
                )}
              </div>
              <button
                class="button full"
                disabled={checking || unavailable.length > 0}
                onClick={() => void add()}
              >
                {checking
                  ? 'Comprobando tu mezcla…'
                  : editing
                    ? 'Guardar cambios'
                    : 'Me la llevo'}{' '}
                <span>↗</span>
              </button>
              {!editing && (
                <button
                  class="button button-whatsapp full buy-now"
                  disabled={checking || unavailable.length > 0}
                  onClick={async () => {
                    if (await add()) location.assign('/carrito');
                  }}
                >
                  La quiero por WhatsApp <span>↗</span>
                </button>
              )}
              {inquiry && unavailable.length > 0 && (
                <a
                  class="whatsapp-link product-whatsapp"
                  href={inquiry}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Preguntar por este diseño ↗
                </a>
              )}
              <p role="alert" class="error">
                {error}
              </p>
              <p role="status" class="success">
                {status}{' '}
                {status.startsWith('¡') && (
                  <a class="text-link" href="/carrito">
                    Ver mi bolsa →
                  </a>
                )}
              </p>
              <p class="checkout-hint">
                Revisa tu mezcla, elige entrega y conversemos por WhatsApp.
                Colores, acabado y arte final sujetos a confirmación.
              </p>
            </section>
          </fieldset>
        </div>
      </div>
      {favorites.length > 0 && (
        <section class="saved-designs">
          <p class="eyebrow">PARA ESE OTRO PLAN</p>
          <h2>Tus mezclas favoritas.</h2>
          <p>
            Guardadas en este navegador, listas para volver a enamorarte.{' '}
            <a class="text-link" href="/favoritas">
              Ver Mis favoritas ↗
            </a>
          </p>
          <div class="inventory-grid">
            {favorites.map((f) => (
              <article class="inventory-card">
                <h3>{totes.find((t) => t.id === f.tote)?.name}</h3>
                {f.customText && <blockquote>«{f.customText}»</blockquote>}
                <p>
                  {f.variant} ·{' '}
                  {Object.values(f.counts).reduce((s, n) => s + n, 0)} pines
                </p>
                <div class="choices">
                  <button
                    class="choice"
                    onClick={() => {
                      setDesign(f);
                      setShare('');
                      setError('');
                      setStatus(
                        'Tu mezcla está de vuelta. ¿Le damos otra vuelta?',
                      );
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
    </>
  );
}
