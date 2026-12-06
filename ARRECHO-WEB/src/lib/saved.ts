import { totes, extras, pines } from '../data/store';
import { parseDesign, type Design } from './design';

const PRODUCT_KEY = 'arrecho-favorites-v1',
  DESIGN_KEY = 'arrecho-designs',
  EVENT = 'arrecho:saved';
const products = new Set([...totes, ...extras].map((p) => p.id));
function read(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw && raw.length < 100000 ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new Event(EVENT));
    return true;
  } catch {
    return false;
  }
}
export function readSavedProducts(): string[] {
  const data = read(PRODUCT_KEY);
  return Array.isArray(data)
    ? [
        ...new Set(
          data.filter(
            (id): id is string => typeof id === 'string' && products.has(id),
          ),
        ),
      ].slice(0, 24)
    : [];
}
export function toggleSavedProduct(id: string) {
  if (!products.has(id)) return false;
  const current = readSavedProducts();
  return write(
    PRODUCT_KEY,
    current.includes(id)
      ? current.filter((p) => p !== id)
      : [id, ...current].slice(0, 24),
  );
}
export function canonicalDesign(value: Design): Design | null {
  const d = parseDesign(JSON.stringify(value));
  if (!d) return null;
  const counts: Design['counts'] = {},
    points: Design['points'] = {},
    pinTexts: Record<string, string> = {};
  for (const pin of pines) {
    const n = d.counts[pin.id] || 0;
    if (!n) continue;
    counts[pin.id] = n;
    if (pin.customizable && d.pinTexts?.[pin.id])
      pinTexts[pin.id] = d.pinTexts[pin.id];
    for (let j = 0; j < n; j++) {
      const key = `${pin.id}:${j}`;
      if (d.points[key]) points[key] = d.points[key];
    }
  }
  return {
    tote: d.tote,
    variant: d.variant,
    counts,
    points,
    ...(totes.find((t) => t.id === d.tote)?.customizable
      ? { customText: d.customText }
      : {}),
    ...(Object.keys(pinTexts).length ? { pinTexts } : {}),
  };
}
export const designKey = (d: Design) => JSON.stringify(canonicalDesign(d));
export function readSavedDesigns(): Design[] {
  const data = read(DESIGN_KEY);
  if (!Array.isArray(data)) return [];
  const seen = new Set<string>();
  return data
    .map(canonicalDesign)
    .filter((d): d is Design => {
      if (!d) return false;
      const key = designKey(d);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 8);
}
export function saveDesign(value: Design) {
  const d = canonicalDesign(value);
  return (
    !!d &&
    write(
      DESIGN_KEY,
      [
        d,
        ...readSavedDesigns().filter((f) => designKey(f) !== designKey(d)),
      ].slice(0, 8),
    )
  );
}
export function removeSavedDesign(value: Design) {
  return write(
    DESIGN_KEY,
    readSavedDesigns().filter((d) => designKey(d) !== designKey(value)),
  );
}
export function subscribeSaved(fn: () => void) {
  window.addEventListener(EVENT, fn);
  window.addEventListener('storage', fn);
  return () => {
    window.removeEventListener(EVENT, fn);
    window.removeEventListener('storage', fn);
  };
}
