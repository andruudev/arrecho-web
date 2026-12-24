import { useEffect, useRef, useState } from 'preact/hooks';
import { totes, pines, storeConfig } from '../../data/store';
import {
  personalizationLimits,
  normalizePhrase,
  phraseError,
  customToteError,
} from '../../data/personalization.mjs';
import { useCustomizerMotion } from '../../lib/use-customizer-motion';
import { useStock } from '../../lib/use-stock';
import { checkAvailability } from '../../lib/inventory';
import { whatsappUrl, productInquiry } from '../../lib/whatsapp';
import { api } from '../../lib/api';
import { errorMessage } from '../../lib/errors';
import {
  money,
  readCart,
  subscribe as subscribeCart,
  type CartItem,
} from '../../lib/cart';
import {
  customArtPlacement,
  initialDesign,
  parseDesign,
  designLink,
  type CustomArtPlacement,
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

type CustomMode = 'phrase' | 'image' | 'both';

async function compressImageToDataUrl(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(Error('No pudimos leer esa imagen.'));
      el.src = url;
    });
    const maxSide = 520;
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw Error('No pudimos procesar la imagen en este navegador.');
    ctx.drawImage(img, 0, 0, width, height);
    let dataUrl = canvas.toDataURL('image/webp', 0.84);
    if (!dataUrl.startsWith('data:image/webp')) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.84);
    }
    if (dataUrl.length > personalizationLimits.maxImageDataUrl) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.68);
    }
    if (dataUrl.length > personalizationLimits.maxImageDataUrl) {
      throw Error(
        'La imagen sigue muy pesada. Prueba con otra más pequeña o sencilla.',
      );
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function Customizer() {
  const stock = useStock();
  const [editing, setEditing] = useState<CartEdit | null>(null),
    [editError, setEditError] = useState(false);
  const [checking, setChecking] = useState(false);
  const artDrag = useRef<{
    id: number;
    x: number;
    y: number;
    origin: CustomArtPlacement;
  } | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [localImagePreview, setLocalImagePreview] = useState('');
  const [customMode, setCustomMode] = useState<CustomMode>('both');
  const [share, setShare] = useState(''),
    [design, setDesign] = useState<Design>(initialDesign),
    [status, setStatus] = useState(''),
    [error, setError] = useState(''),
    [favorites, setFavorites] = useState<Design[]>([]),
    [modal, setModal] = useState<'added' | 'error' | null>(null);
  const { tote: id, variant, counts, points } = design;
  const tote = totes.find((t) => t.id === id)!;
  const count = Object.values(counts).reduce((s, n) => s + n, 0);
  const featuredTotes = ['que-bestia', 'chulla-vida', 'de-una']
    .map((featuredId) => totes.find((item) => item.id === featuredId))
    .filter((item): item is (typeof totes)[number] => Boolean(item));

  useEffect(() => {
    const query = new URLSearchParams(location.search),
      shared = parseDesign(query.get('mix'));
    if (query.has('edit')) {
      const edit = readCartEdit(query.get('edit'));
      if (edit) {
        setEditing(edit);
        setDesign(edit.design);
        if (edit.design.customImageId && edit.design.customText)
          setCustomMode('both');
        else if (edit.design.customImageId) setCustomMode('image');
        else setCustomMode('phrase');
      } else {
        setEditError(true);
        setError(
          'Esta edición venció o ya fue guardada. Vuelve a tu carrito para abrirla otra vez.',
        );
      }
    } else if (shared) {
      setDesign(shared);
      if (shared.customImageId && shared.customText) setCustomMode('both');
      else if (shared.customImageId) setCustomMode('image');
      else setCustomMode('phrase');
    } else {
      const initial = query.get('tote'),
        preset = pinPresets.find((p) => p.id === query.get('preset'));
      setDesign({
        ...initialDesign(),
        ...(totes.some((t) => t.id === initial) ? { tote: initial! } : {}),
        ...(preset ? { counts: { ...preset.counts } } : {}),
      });
      if (query.has('mix'))
        setError(
          'Ese enlace no está completo. Aquí tienes la tote beige lista para armar.',
        );
    }
    const refresh = () => setFavorites(readSavedDesigns());
    refresh();
    return subscribeSaved(refresh);
  }, []);

  const [cartItems, setCartItems] = useState<CartItem[]>([]);

  useEffect(() => {
    const refresh = () => setCartItems(readCart());
    refresh();
    return subscribeCart(refresh);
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

  function switchCustomMode(mode: CustomMode) {
    setCustomMode(mode);
    if (mode === 'phrase') {
      setLocalImagePreview('');
      update({ customImageId: undefined });
    } else if (mode === 'image') {
      update({ customText: undefined });
    }
  }

  async function handleFileUpload(file: File | undefined) {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Sube una imagen en formato PNG, JPG o WebP.');
      setModal('error');
      return;
    }
    setUploadingImage(true);
    setError('');
    try {
      const dataUrl = await compressImageToDataUrl(file);
      const res = await api<{ id: string }>('/images', {
        method: 'POST',
        body: JSON.stringify({ dataUrl }),
      });
      setLocalImagePreview(dataUrl);
      update({ tote: 'tu-frase', customImageId: res.id });
      setStatus('¡Imagen subida! Ya puedes verla en la vista previa.');
    } catch (e) {
      setError(errorMessage(e));
      setModal('error');
    } finally {
      setUploadingImage(false);
    }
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

  function updateArt(patch: Partial<CustomArtPlacement>) {
    setDesign((d) => ({
      ...d,
      customArt: customArtPlacement({ ...d.customArt, ...patch }),
    }));
    setShare('');
    setStatus('');
  }

  function startArtDrag(e: PointerEvent) {
    if (e.button !== 0) return;
    const target = e.currentTarget as HTMLElement;
    e.preventDefault();
    target.setPointerCapture(e.pointerId);
    artDrag.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      origin: customArtPlacement(design.customArt),
    };
  }

  function moveArt(e: PointerEvent) {
    const drag = artDrag.current,
      target = e.currentTarget as HTMLElement,
      rect = target.parentElement?.getBoundingClientRect();
    if (!drag || drag.id !== e.pointerId || !rect || !rect.width) return;
    updateArt({
      x: drag.origin.x + ((e.clientX - drag.x) / rect.width) * 270,
      y: drag.origin.y + ((e.clientY - drag.y) / rect.height) * 300,
    });
  }

  function endArtDrag(e: PointerEvent) {
    const target = e.currentTarget as HTMLElement;
    if (target.hasPointerCapture(e.pointerId))
      target.releasePointerCapture(e.pointerId);
    artDrag.current = null;
  }

  function handleArtKeyDown(e: KeyboardEvent) {
    const delta: Record<string, [number, number]> = {
      ArrowLeft: [-4, 0],
      ArrowRight: [4, 0],
      ArrowUp: [0, -4],
      ArrowDown: [0, 4],
    };
    if (delta[e.key]) {
      e.preventDefault();
      const current = customArtPlacement(design.customArt);
      updateArt({
        x: current.x + delta[e.key][0],
        y: current.y + delta[e.key][1],
      });
    } else if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      updateArt({ scale: customArtPlacement(design.customArt).scale + 0.05 });
    } else if (e.key === '-') {
      e.preventDefault();
      updateArt({ scale: customArtPlacement(design.customArt).scale - 0.05 });
    } else if (e.key.toLowerCase() === 'r') {
      e.preventDefault();
      updateArt({ rotation: 0 });
    }
  }

  function validation() {
    if (tote.customizable) {
      const activeText = customMode === 'image' ? undefined : design.customText;
      const activeImg =
        customMode === 'phrase' ? undefined : design.customImageId;
      if (customMode === 'both' && (!normalizePhrase(activeText) || !activeImg))
        return 'En modo Frase + imagen, escribe tu frase y sube tu diseño (o cambia a Solo frase / Solo imagen).';
      if (customMode === 'image' && !activeImg)
        return 'Sube una imagen para tu tote personalizada.';
      if (customMode === 'phrase' && !normalizePhrase(activeText))
        return 'Escribe la frase para tu tote personalizada.';
      const e = customToteError({
        customText: activeText,
        customImageId: activeImg,
      });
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

  function snapshot(): Design {
    const activeText =
      tote.customizable && customMode !== 'image'
        ? normalizePhrase(design.customText) || undefined
        : undefined;
    const activeImg =
      tote.customizable && customMode !== 'phrase'
        ? design.customImageId
        : undefined;
    return {
      ...design,
      variant: 'Crudo natural',
      customText: activeText,
      customImageId: activeImg,
      customArt:
        tote.customizable && (activeText || activeImg) && design.customArt
          ? customArtPlacement(design.customArt)
          : undefined,
      pinTexts: counts['tu-pin']
        ? { 'tu-pin': normalizePhrase(design.pinTexts?.['tu-pin']) }
        : undefined,
    };
  }

  async function add(goToCart = false) {
    if (checking || uploadingImage) return false;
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
    if (saveDesign(snapshot())) setStatus('Guardada en Guardados.');
    else {
      setError('No pudimos guardar tu diseño en este navegador.');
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

  const currentItem: CartItem = {
    key: 'preview',
    name: `Tote ${tote.name}`,
    price,
    quantity: 1,
    toteId: id,
    variant,
    pins: selected,
  };
  const availabilityItems = editing
    ? [
        ...cartItems.filter((item) => item.key !== editing.key),
        { ...currentItem, quantity: editing.quantity },
      ]
    : [...cartItems, currentItem];
  const unavailable = stock.rows
    ? checkAvailability(availabilityItems, stock.rows).shortages
    : [];
  const selectedStock = stock.rows?.find(
    (s) => s.sku === `${id}:Crudo natural`,
  )?.quantity;
  const inquiry = whatsappUrl(productInquiry(tote));
  const phrase = tote.customizable
    ? customMode === 'image'
      ? ''
      : normalizePhrase(design.customText) || ''
    : tote.phrase;
  const activeImageSrc =
    tote.customizable && customMode !== 'phrase' && design.customImageId
      ? localImagePreview || `/api/images/${design.customImageId}`
      : '';
  const customArt = customArtPlacement(design.customArt);
  const customPreview = tote.customizable && (activeImageSrc || phrase);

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
                {customPreview ? (
                  <div
                    class="bag-custom-art"
                    role="button"
                    tabIndex={0}
                    aria-label="Mover tu diseño o frase. Usa las flechas, más y menos para ajustarlo."
                    style={{
                      left: `${(customArt.x / 270) * 100}%`,
                      top: `${(customArt.y / 300) * 100}%`,
                      background: activeImageSrc ? 'transparent' : tote.color,
                      transform: `translate(-50%, -50%) rotate(${customArt.rotation}deg) scale(${customArt.scale})`,
                    }}
                    onPointerDown={startArtDrag}
                    onPointerMove={moveArt}
                    onPointerUp={endArtDrag}
                    onPointerCancel={endArtDrag}
                    onKeyDown={handleArtKeyDown}
                  >
                    {activeImageSrc && (
                      <img
                        src={activeImageSrc}
                        alt="Tu diseño subido"
                        class="bag-uploaded-img"
                      />
                    )}
                    {phrase && (
                      <span class="bag-uploaded-caption">{phrase}</span>
                    )}
                  </div>
                ) : (
                  <div
                    class={`bag-print ${tote.customizable ? 'custom-print' : ''}`}
                    style={{
                      background: tote.color,
                      '--phrase-size':
                        (phrase || 'A TU MANERA').length > 30
                          ? 6.3
                          : (phrase || 'A TU MANERA').length > 16
                            ? 8
                            : 11,
                      '--phrase-fallback':
                        (phrase || 'A TU MANERA').length > 30
                          ? '17px'
                          : (phrase || 'A TU MANERA').length > 16
                            ? '22px'
                            : '30px',
                    }}
                  >
                    {phrase || 'A TU\nMANERA'}
                  </div>
                )}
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
              <span>Total: {money(price - discount)}</span>
              <span>
                {count} {count === 1 ? 'pin' : 'pines'} ✳
              </span>
            </div>
          </div>
          <p class="checkout-hint">
            Arrastra los pines sobre la bolsa para ubicarlos. Vista ilustrativa.
          </p>
          {customPreview && (
            <div class="custom-art-controls" aria-label="Ajustes de tu diseño">
              <p>Arrastra tu diseño o frase. También puedes ajustarlo:</p>
              <div>
                <span class="custom-art-readout" aria-live="polite">
                  {Math.round(customArt.scale * 100)}% · {customArt.rotation}°
                </span>
                <button
                  class="choice"
                  type="button"
                  aria-label="Reducir diseño"
                  onClick={() => updateArt({ scale: customArt.scale - 0.1 })}
                >
                  −
                </button>
                <button
                  class="choice"
                  type="button"
                  aria-label="Girar a la izquierda"
                  onClick={() =>
                    updateArt({ rotation: customArt.rotation - 5 })
                  }
                >
                  ↺
                </button>
                <button
                  class="choice"
                  type="button"
                  aria-label="Girar a la derecha"
                  onClick={() =>
                    updateArt({ rotation: customArt.rotation + 5 })
                  }
                >
                  ↻
                </button>
                <button
                  class="choice"
                  type="button"
                  aria-label="Aumentar diseño"
                  onClick={() => updateArt({ scale: customArt.scale + 0.1 })}
                >
                  +
                </button>
                <button
                  class="stock-retry"
                  type="button"
                  onClick={() => updateArt(customArtPlacement())}
                >
                  Centrar ↺
                </button>
              </div>
            </div>
          )}
          <div class="preview-actions">
            <button class="choice" type="button" onClick={save}>
              🔖 Guardar diseño
            </button>
            <button class="choice" type="button" onClick={shareDesign}>
              Compartir enlace ↗
            </button>
          </div>
          {!validation() && !design.customImageId && (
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

        <div class="builder-controls" aria-busy={checking || uploadingImage}>
          <fieldset
            class="builder-control-fields"
            disabled={checking || uploadingImage}
          >
            <section class="control-block">
              <div class="control-heading">
                <span>01</span>
                <div>
                  <h2>Elige tu diseño o sube el tuyo ($12)</h2>
                  <p>
                    Escoge una frase lista, o personalízala con tu imagen y/o tu
                    propia frase.
                  </p>
                </div>
              </div>
              <div class="design-picker-grid" aria-label="Diseños destacados">
                {featuredTotes.map((item, index) => (
                  <button
                    type="button"
                    key={item.id}
                    class={`design-tile ${id === item.id ? 'active' : ''}`}
                    aria-pressed={id === item.id}
                    onClick={() => update({ tote: item.id })}
                    style={{
                      '--tile-accent': item.color,
                      '--tile-index': index,
                    }}
                  >
                    <span class="design-tile-art" aria-hidden="true">
                      <span>{item.phrase.replace('\n', ' ')}</span>
                      <i>✳</i>
                    </span>
                    <span class="design-tile-meta">
                      <strong>{item.name}</strong>
                      <small>{item.description}</small>
                    </span>
                    <span class="design-tile-check" aria-hidden="true">
                      {id === item.id ? '✓' : '↗'}
                    </span>
                  </button>
                ))}
                <button
                  type="button"
                  class={`design-tile design-tile-custom ${tote.customizable ? 'active' : ''}`}
                  aria-pressed={Boolean(tote.customizable)}
                  onClick={() => update({ tote: 'tu-frase' })}
                >
                  <span
                    class="design-tile-art custom-tile-art"
                    aria-hidden="true"
                  >
                    <span>
                      HECHA
                      <br />
                      POR TI
                    </span>
                    <i>＋</i>
                  </span>
                  <span class="design-tile-meta">
                    <strong>Tu idea, tu tote</strong>
                    <small>
                      Sube tu arte, escribe una frase o combina ambos.
                    </small>
                  </span>
                  <span class="design-tile-check" aria-hidden="true">
                    {tote.customizable ? '✓' : '↗'}
                  </span>
                </button>
              </div>
              <div class="builder-select-row builder-all-designs">
                <label class="field builder-select-field">
                  <span>¿Buscas otra frase?</span>
                  <select
                    aria-label="Elige el diseño o frase de tu tote"
                    value={id}
                    onChange={(e) => update({ tote: e.currentTarget.value })}
                  >
                    {totes.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.customizable
                          ? '✎ Personalizada: subir imagen y/o escribir frase ($12)'
                          : `${t.name} — ${t.description}`}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {tote.customizable && (
                <div class="custom-studio-panel">
                  <div
                    class="custom-mode-tabs"
                    role="group"
                    aria-label="Tipo de personalización"
                  >
                    {(
                      [
                        ['both', 'Frase + imagen'],
                        ['image', 'Solo imagen'],
                        ['phrase', 'Solo frase'],
                      ] as const
                    ).map(([mode, label]) => (
                      <button
                        key={mode}
                        type="button"
                        class={`choice ${customMode === mode ? 'active' : ''}`}
                        aria-pressed={customMode === mode}
                        onClick={() => switchCustomMode(mode)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {customMode !== 'image' && (
                    <div class="phrase-editor">
                      <label class="field">
                        Tu frase para estampar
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
                          Hasta {personalizationLimits.tote} caracteres.
                        </span>
                        <span>
                          {(design.customText || '').length}/
                          {personalizationLimits.tote}
                        </span>
                      </div>
                    </div>
                  )}

                  {customMode !== 'phrase' && (
                    <div class="image-upload-box">
                      <div class="upload-art" aria-hidden="true">
                        {activeImageSrc ? (
                          <img src={activeImageSrc} alt="" />
                        ) : (
                          <span>✳</span>
                        )}
                      </div>
                      <div class="upload-copy">
                        <span class="upload-kicker">TU ARTE, EN EL CENTRO</span>
                        <strong>
                          {design.customImageId
                            ? 'Quedó cargado, ñaño.'
                            : 'Dale un espacio a tu idea.'}
                        </strong>
                        <p>
                          Elige una imagen desde tu dispositivo. La verás sobre
                          la tote y nuestro equipo la tendrá presente para
                          coordinar el estampado contigo.
                        </p>
                      </div>
                      <label class="image-upload-label">
                        <strong>
                          {uploadingImage
                            ? 'Preparando tu diseño…'
                            : design.customImageId
                              ? 'Cambiar imagen ↗'
                              : 'Elegir mi imagen ↗'}
                        </strong>
                        <small>
                          PNG, JPG o WebP · se ajusta para la vista previa
                        </small>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={(e) => {
                            const file = e.currentTarget.files?.[0];
                            void handleFileUpload(file);
                            e.currentTarget.value = '';
                          }}
                        />
                      </label>
                      {design.customImageId && (
                        <div class="uploaded-image-bar">
                          <span>
                            <i /> Imagen lista para tu pedido
                          </span>
                          <button
                            type="button"
                            class="stock-retry"
                            onClick={() => {
                              setLocalImagePreview('');
                              update({ customImageId: undefined });
                            }}
                          >
                            Quitar imagen
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </section>

            <section class="control-block">
              <div class="control-heading">
                <span>02</span>
                <div>
                  <h2>Color de tela</h2>
                  <p>Tela beige natural, lavable y reutilizable.</p>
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
                    Elige pines sueltos uno por uno o escoge un pack armado más
                    abajo. Con 3+ pines ahorras{' '}
                    {money(storeConfig.comboDiscount)}.
                  </p>
                </div>
              </div>

              <div class="pins-subsection-head">
                <strong>Los mejores pines por separado ($2 c/u)</strong>
                {count > 0 && (
                  <button
                    type="button"
                    class="stock-retry"
                    onClick={() =>
                      update({ counts: {}, points: {}, pinTexts: {} })
                    }
                  >
                    Quitar pines ({count})
                  </button>
                )}
              </div>

              <div class="pin-options pin-options-compact">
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
                            <option value="">Ubicar en la tote…</option>
                            {zones.map((z, i) => (
                              <option value={i}>{z}</option>
                            ))}
                          </select>
                        </label>
                      ) : (
                        <span class="pin-optional">Toca + para añadir</span>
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

              <div class="preset-quick-bar">
                <div class="preset-quick-head">
                  <strong>
                    O elige un Pack de 3 pines listo ($5 extra — Combo $17):
                  </strong>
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
                      <strong>Pack {p.name}</strong>
                      <small>{p.description}</small>
                    </button>
                  ))}
                </div>
              </div>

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
                    Stock insuficiente al sumar esta selección a tu bolsa:{' '}
                    {unavailable
                      .map((s) =>
                        s.available === 0
                          ? `${s.name} está agotado`
                          : `${s.name} (hay ${s.available}, necesitarías ${s.requested})`,
                      )
                      .join('; ')}
                    .
                  </p>
                )}
              </div>
              <div class="builder-cta-stack">
                <button
                  type="button"
                  class="button full"
                  disabled={
                    checking || uploadingImage || unavailable.length > 0
                  }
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
                    disabled={
                      checking || uploadingImage || unavailable.length > 0
                    }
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
                carrito sin enviarse todavía. En el carrito ingresas tu nombre y
                WhatsApp, confirmas y envías tu pedido.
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
              Ver todas en Guardados ↗
            </a>
          </p>
          <div class="inventory-grid">
            {favorites.map((f, idx) => (
              <article class="inventory-card" key={idx}>
                <h3>{totes.find((t) => t.id === f.tote)?.name}</h3>
                {f.customText && <blockquote>«{f.customText}»</blockquote>}
                {f.customImageId && (
                  <p>
                    <small>🖼 Imagen: {f.customImageId}</small>
                  </p>
                )}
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
                      if (f.customImageId && f.customText)
                        setCustomMode('both');
                      else if (f.customImageId) setCustomMode('image');
                      else setCustomMode('phrase');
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
