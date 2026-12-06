import { totes, pines } from '../data/store';
import {
  personalizationLimits,
  normalizePhrase,
  phraseError,
} from '../data/personalization.mjs';
export type Design = {
  tote: string;
  variant: string;
  counts: Record<string, number>;
  points: Record<string, [number, number]>;
  customText?: string;
  pinTexts?: Record<string, string>;
};
export const initialDesign = (): Design => ({
  tote: totes[0].id,
  variant: 'Crudo natural',
  counts: {},
  points: {},
});
export function parseDesign(raw: string | null): Design | null {
  try {
    if (!raw || raw.length > 8000) return null;
    const d = JSON.parse(raw);
    if (
      !totes.some((t) => t.id === d.tote) ||
      !['Crudo natural', 'Negro'].includes(d.variant)
    )
      return null;
    const counts: Design['counts'] = {},
      points: Design['points'] = {};
    let total = 0;
    for (const p of pines) {
      const n = d.counts?.[p.id] ?? 0;
      if (!Number.isInteger(n) || n < 0 || n > 5) return null;
      total += n;
      if (n > 0 || Object.hasOwn(d.counts || {}, p.id)) counts[p.id] = n;
      for (let j = 0; j < n; j++) {
        const key = `${p.id}:${j}`,
          xy = d.points?.[key];
        if (xy) {
          if (
            !Array.isArray(xy) ||
            xy.length !== 2 ||
            !xy.every(Number.isFinite)
          )
            return null;
          points[key] = [
            Math.max(0, Math.min(232, xy[0])),
            Math.max(0, Math.min(262, xy[1])),
          ];
        }
      }
    }
    if (total > personalizationLimits.maxPins) return null;
    const result: Design = { tote: d.tote, variant: d.variant, counts, points };
    if (d.customText !== undefined) {
      if (phraseError(d.customText)) return null;
      result.customText = normalizePhrase(d.customText);
    }
    if (d.pinTexts !== undefined) {
      const texts: Record<string, string> = {};
      for (const p of pines.filter((p) => p.customizable)) {
        const text = d.pinTexts?.[p.id];
        if (text !== undefined) {
          if (phraseError(text, 'pin')) return null;
          texts[p.id] = normalizePhrase(text);
        }
      }
      if (Object.keys(texts).length) result.pinTexts = texts;
    }
    if (
      totes.find((t) => t.id === d.tote)?.customizable &&
      phraseError(result.customText)
    )
      return null;
    if (
      pines.some(
        (p) =>
          p.customizable &&
          counts[p.id] &&
          phraseError(result.pinTexts?.[p.id], 'pin'),
      )
    )
      return null;
    return result;
  } catch {
    return null;
  }
}
export function designPath(d: Design) {
  return `/armar-tote?${new URLSearchParams({ mix: JSON.stringify(d) })}`;
}
export function designLink(d: Design, origin: string) {
  return new URL(designPath(d), origin).toString();
}
