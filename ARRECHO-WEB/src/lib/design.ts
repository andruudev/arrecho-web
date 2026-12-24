import { totes, pines } from '../data/store';
import {
  personalizationLimits,
  normalizePhrase,
  phraseError,
  customToteError,
  isValidImageId,
} from '../data/personalization.mjs';
export type Design = {
  tote: string;
  variant: string;
  counts: Record<string, number>;
  points: Record<string, [number, number]>;
  customText?: string;
  customImageId?: string;
  customArt?: CustomArtPlacement;
  pinTexts?: Record<string, string>;
};
export type CustomArtPlacement = {
  x: number;
  y: number;
  scale: number;
  rotation: number;
};
export const initialCustomArt: CustomArtPlacement = {
  x: 135,
  y: 137,
  scale: 1,
  rotation: 0,
};
const clamp = (value: unknown, min: number, max: number, fallback: number) =>
  typeof value === 'number' && Number.isFinite(value)
    ? Math.max(min, Math.min(max, value))
    : fallback;
export function customArtPlacement(value?: Partial<CustomArtPlacement>) {
  return {
    x: clamp(value?.x, 60, 210, initialCustomArt.x),
    y: clamp(value?.y, 75, 205, initialCustomArt.y),
    scale: clamp(value?.scale, 0.55, 1.45, initialCustomArt.scale),
    rotation: clamp(value?.rotation, -30, 30, initialCustomArt.rotation),
  } satisfies CustomArtPlacement;
}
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
    if (!totes.some((t) => t.id === d.tote) || d.variant !== 'Crudo natural')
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
      const normalized = normalizePhrase(d.customText);
      if (
        typeof d.customText !== 'string' ||
        normalized.length > personalizationLimits.tote
      )
        return null;
      if (normalized) result.customText = normalized;
    }
    if (d.customImageId !== undefined) {
      if (!isValidImageId(d.customImageId)) return null;
      result.customImageId = d.customImageId;
    }
    if (d.customArt !== undefined)
      result.customArt = customArtPlacement(d.customArt);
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
      customToteError({
        customText: result.customText,
        customImageId: result.customImageId,
      })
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
