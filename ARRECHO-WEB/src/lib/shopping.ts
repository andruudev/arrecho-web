import { totes, pines, extras } from '../data/store';
import {
  normalizePhrase,
  phraseError,
  customToteError,
  isValidImageId,
  personalizationLimits,
} from '../data/personalization.mjs';
import { isCartItem, readCart, writeCart, type CartItem } from './cart';
import { customArtPlacement, parseDesign, type Design } from './design';
import { checkAvailability, inventoryRequirements } from './inventory';
import { loadStock } from './stock-store';

const LAST_MIX = 'arrecho-last-mix-v1';
import { designPoint } from './design-geometry';
export { designPoint, designAnchors } from './design-geometry';
export function itemFromDesign(value: Design): CartItem {
  const d = parseDesign(JSON.stringify(value));
  if (!d)
    throw Error(
      'Esta mezcla necesita una revisión. Ábrela en el personalizador.',
    );
  const pins = pines
    .filter((p) => d.counts[p.id] > 0)
    .map((p) => ({
      id: p.id,
      name: p.name,
      price: p.price,
      quantity: d.counts[p.id],
      position: Array.from({ length: d.counts[p.id] }, (_, j) => {
        const [x, y] = designPoint(d, p.id, j);
        return `#${j + 1}: ${Math.round((x / 232) * 100)}% horizontal, ${Math.round((y / 262) * 100)}% vertical`;
      }).join('; '),
      ...(p.customizable ? { text: normalizePhrase(d.pinTexts?.[p.id]) } : {}),
    }));
  const tote = totes.find((t) => t.id === d.tote)!,
    text = tote.customizable
      ? normalizePhrase(d.customText) || undefined
      : undefined,
    imageId =
      tote.customizable && isValidImageId(d.customImageId)
        ? d.customImageId
        : undefined;
  const customArt =
    tote.customizable && (text || imageId) && d.customArt
      ? customArtPlacement(d.customArt)
      : undefined;
  return {
    key: JSON.stringify([
      d.tote,
      d.variant,
      text,
      imageId,
      pins,
      ...(customArt ? [customArt] : []),
    ]),
    name: `Tote ${tote.name}`,
    price: tote.price + pins.reduce((s, p) => s + p.price * p.quantity, 0),
    quantity: 1,
    toteId: d.tote,
    variant: d.variant,
    ...(text ? { customText: text } : {}),
    ...(imageId ? { customImageId: imageId } : {}),
    pins,
    design: customArt ? { ...d, customArt } : d,
  };
}
/** Rebuild from the current catalog. Historical prices and extra properties are discarded. */
export function repriceItem(value: unknown): CartItem {
  if (!isCartItem(value) || value.quantity > 50)
    throw Error('Una de las cantidades necesita revisión.');
  if (!value.toteId) {
    const product = extras.find((p) => p.id === value.key);
    if (!product)
      throw Error('Uno de estos productos ya no está en la colección.');
    return {
      key: product.id,
      name: product.name,
      price: product.price,
      quantity: value.quantity,
    };
  }
  const tote = totes.find((t) => t.id === value.toteId);
  if (!tote || value.variant !== 'Crudo natural')
    throw Error('Esta tote necesita revisión en el personalizador.');
  if (
    tote.customizable &&
    customToteError({
      customText: value.customText,
      customImageId: value.customImageId,
    })
  )
    throw Error('Revisa la frase o diseño de tu tote.');
  const seen = new Set<string>();
  const pins = (value.pins || []).map((p) => {
    const pin = pines.find((i) => i.id === p.id);
    if (!pin || seen.has(p.id) || p.quantity > 5 || p.position.length > 500)
      throw Error('Uno de los pines necesita revisión.');
    seen.add(p.id);
    if (pin.customizable && phraseError(p.text, 'pin'))
      throw Error('Revisa la frase de tu pin.');
    return {
      id: pin.id,
      name: pin.name,
      price: pin.price,
      quantity: p.quantity,
      position: p.position,
      ...(pin.customizable ? { text: normalizePhrase(p.text) } : {}),
    };
  });
  if (pins.reduce((n, p) => n + p.quantity, 0) > personalizationLimits.maxPins)
    throw Error('Esta mezcla tiene demasiados pines.');
  const text = tote.customizable
    ? normalizePhrase(value.customText) || undefined
    : undefined;
  const imageId =
    tote.customizable && isValidImageId(value.customImageId)
      ? value.customImageId
      : undefined;
  const customArt =
    tote.customizable && (text || imageId) && value.design?.customArt
      ? customArtPlacement(value.design?.customArt)
      : undefined;
  const result: CartItem = {
    key: JSON.stringify([
      tote.id,
      value.variant,
      text,
      imageId,
      pins,
      ...(customArt ? [customArt] : []),
    ]),
    name: `Tote ${tote.name}`,
    toteId: tote.id,
    variant: value.variant,
    quantity: value.quantity,
    price: tote.price + pins.reduce((s, p) => s + p.price * p.quantity, 0),
    pins,
    ...(text ? { customText: text } : {}),
    ...(imageId ? { customImageId: imageId } : {}),
  };
  if (value.design) {
    const d = parseDesign(JSON.stringify(value.design));
    if (d && itemFromDesign(d).key === result.key) result.design = d;
  }
  return result;
}
export function designFromItem(item: CartItem): Design | null {
  if (!item.toteId) return null;
  if (item.design) {
    const d = parseDesign(JSON.stringify(item.design));
    if (d && itemFromDesign(d).key === item.key) return d;
  }
  const counts: Design['counts'] = {},
    points: Design['points'] = {},
    pinTexts: Record<string, string> = {};
  for (const pin of item.pins || []) {
    counts[pin.id] = pin.quantity;
    if (pin.text) pinTexts[pin.id] = pin.text;
    for (const match of pin.position.matchAll(
      /#(\d+):\s*([\d.]+)% horizontal,\s*([\d.]+)% vertical/g,
    )) {
      const j = Number(match[1]) - 1;
      if (j >= 0 && j < pin.quantity)
        points[`${pin.id}:${j}`] = [
          (Number(match[2]) * 232) / 100,
          (Number(match[3]) * 262) / 100,
        ];
    }
  }
  return parseDesign(
    JSON.stringify({
      tote: item.toteId,
      variant: item.variant,
      counts,
      points,
      pinTexts,
      ...(item.customText ? { customText: item.customText } : {}),
      ...(item.customImageId ? { customImageId: item.customImageId } : {}),
    }),
  );
}
export function readLastMix(): CartItem[] {
  try {
    const raw = localStorage.getItem(LAST_MIX);
    if (!raw || raw.length > 100000) return [];
    const data = JSON.parse(raw);
    return Array.isArray(data) && data.length > 0 && data.length <= 50
      ? data.map(repriceItem)
      : [];
  } catch {
    return [];
  }
}
export function saveLastMix(items: CartItem[]) {
  try {
    localStorage.setItem(LAST_MIX, JSON.stringify(items.map(repriceItem)));
    return true;
  } catch {
    return false;
  }
}
export function forgetLastMix() {
  try {
    localStorage.removeItem(LAST_MIX);
    return true;
  } catch {
    return false;
  }
}
export function mergeSelection(current: CartItem[], addition: CartItem[]) {
  const next = current.map((i) => ({ ...i }));
  for (const item of addition) {
    const old = next.find((i) => i.key === item.key);
    if (old) {
      Object.assign(old, { ...item, quantity: old.quantity + item.quantity });
      if (old.quantity > 50)
        throw Error('Máximo 50 unidades de una misma mezcla.');
    } else next.push({ ...item });
  }
  if (next.length > 50)
    throw Error('Tu bolsa admite hasta 50 mezclas distintas.');
  return next;
}
export type CartEdit = {
  token: string;
  key: string;
  expected: string;
  quantity: number;
  design: Design;
  expires: number;
};
const EDIT_KEY = 'arrecho-cart-edit:';
export function startCartEdit(key: string) {
  const item = readCart().find((i) => i.key === key),
    design = item && designFromItem(item);
  if (!item || !design)
    throw Error(
      'Esta mezcla necesita revisión. Vuelve a armarla desde el personalizador.',
    );
  const token = crypto.randomUUID(),
    edit: CartEdit = {
      token,
      key,
      expected: JSON.stringify(item),
      quantity: item.quantity,
      design,
      expires: Date.now() + 60 * 60 * 1000,
    };
  try {
    sessionStorage.setItem(EDIT_KEY + token, JSON.stringify(edit));
  } catch {
    throw Error('No pudimos abrir la edición en este navegador.');
  }
  return `/armar-tote?edit=${token}`;
}
export function readCartEdit(token: string | null): CartEdit | null {
  try {
    if (!token || !/^[\w-]{36}$/.test(token)) return null;
    const raw = sessionStorage.getItem(EDIT_KEY + token);
    if (!raw || raw.length > 100000) return null;
    const value = JSON.parse(raw);
    if (
      !value ||
      value.token !== token ||
      !Number.isFinite(value.expires) ||
      value.expires < Date.now()
    ) {
      sessionStorage.removeItem(EDIT_KEY + token);
      return null;
    }
    const design = parseDesign(JSON.stringify(value.design));
    if (
      !design ||
      typeof value.key !== 'string' ||
      typeof value.expected !== 'string' ||
      !Number.isInteger(value.quantity) ||
      value.quantity < 1 ||
      value.quantity > 50
    )
      return null;
    return { ...value, design };
  } catch {
    return null;
  }
}
export function replaceEditedItem(
  current: CartItem[],
  edit: CartEdit,
  item: CartItem,
) {
  const existing = current.find((i) => i.key === edit.key);
  if (!existing || JSON.stringify(existing) !== edit.expected)
    throw Error(
      'Tu bolsa cambió durante la edición. Vuelve a la bolsa y abre el diseño otra vez.',
    );
  return mergeSelection(
    current.filter((i) => i.key !== edit.key),
    [{ ...item, quantity: edit.quantity }],
  );
}
export async function addSelectionToCart(
  selection: CartItem[],
  edit?: CartEdit,
) {
  try {
    if (!selection.length) throw Error('Elige al menos un producto.');
    const freshItems = selection.map(repriceItem),
      stock = await loadStock(true);
    const current = readCart(),
      next = edit
        ? replaceEditedItem(current, edit, freshItems[0])
        : mergeSelection(current, freshItems);
    if (stock.rows) {
      const needed = new Set(Object.keys(inventoryRequirements(freshItems))),
        issues = checkAvailability(next, stock.rows).shortages.filter((i) =>
          needed.has(i.sku),
        );
      if (issues.length)
        throw Error(
          issues
            .map(
              (i) =>
                `${i.name}: ${i.available === 0 ? 'agotado por ahora' : `hay ${i.available} y tu bolsa necesitaría ${i.requested} al sumar esta selección`}.`,
            )
            .join(' '),
        );
    }
    if (!writeCart(next))
      throw Error('No pudimos guardar tu bolsa en este navegador.');
    if (edit)
      try {
        sessionStorage.removeItem(EDIT_KEY + edit.token);
      } catch {}
    return {
      ok: true,
      message: stock.rows
        ? '¡De una! Ya está en tu bolsa.'
        : 'Ya está en tu bolsa. Confirmaremos el stock al reservar.',
    };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error
          ? error.message
          : 'No pudimos preparar esta mezcla.',
    };
  }
}
