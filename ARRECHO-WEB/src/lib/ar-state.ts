import { initialDesign, parseDesign, type Design } from './design';
import { totes } from '../data/store';
export type ARPlacement = {
  x: number;
  y: number;
  scale: number;
  rotation: number;
};
export const initialPlacement = (): ARPlacement => ({
  x: 50,
  y: 52,
  scale: 1,
  rotation: -7,
});
const clamp = (value: number, min: number, max: number, fallback: number) =>
  Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
export function placement(value: ARPlacement): ARPlacement {
  return {
    x: clamp(value.x, 12, 88, 50),
    y: clamp(value.y, 15, 85, 52),
    scale: clamp(value.scale, 0.55, 1.6, 1),
    rotation: clamp(value.rotation, -45, 45, -7),
  };
}
export function arDesign(search: string): Design {
  const params = new URLSearchParams(search),
    shared = parseDesign(params.get('mix'));
  if (shared) return shared;
  const id = params.get('design');
  return {
    ...initialDesign(),
    ...(totes.some((t) => t.id === id && !t.customizable) ? { tote: id! } : {}),
  };
}
export function arPlacement(search: string) {
  const query = new URLSearchParams(search),
    fallback = initialPlacement();
  const read = (key: string, value: number) =>
    query.has(key) ? Number(query.get(key)) : value;
  return placement({
    x: read('x', fallback.x),
    y: read('y', fallback.y),
    scale: read('size', fallback.scale),
    rotation: read('turn', fallback.rotation),
  });
}
export function arPath(design: Design, pose?: ARPlacement) {
  const query = new URLSearchParams({ mix: JSON.stringify(design) });
  if (pose) {
    const p = placement(pose);
    for (const [key, value] of Object.entries({
      x: p.x,
      y: p.y,
      size: p.scale,
      turn: p.rotation,
    }))
      query.set(key, String(Math.round(value * 100) / 100));
  }
  return `/ar?${query}`;
}
export function arLink(design: Design, origin: string, pose?: ARPlacement) {
  return new URL(arPath(design, pose), origin).toString();
}
export function externalARLink(base: string, id: string) {
  if (!base) return '';
  try {
    const url = new URL(base);
    if (url.protocol !== 'https:') return '';
    url.searchParams.set('design', id);
    return url.toString();
  } catch {
    return '';
  }
}
export function phraseLines(text: string, width = 12) {
  const lines: string[] = [];
  let line = '';
  for (const word of text.trim().split(/\s+/u)) {
    for (const part of word.match(new RegExp(`.{1,${width}}`, 'gu')) || []) {
      if (line && line.length + 1 + part.length > width) {
        lines.push(line);
        line = '';
      }
      line += (line ? ' ' : '') + part;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 5);
}
/** Crop video exactly like object-fit: cover, so exports match the preview. */
export function coverCrop(
  width: number,
  height: number,
  targetWidth: number,
  targetHeight: number,
) {
  if (
    [width, height, targetWidth, targetHeight].some(
      (n) => !Number.isFinite(n) || n <= 0,
    )
  )
    throw Error('La cámara todavía no está lista para una captura.');
  const ratio = Math.max(targetWidth / width, targetHeight / height),
    w = targetWidth / ratio,
    h = targetHeight / ratio;
  return { x: (width - w) / 2, y: (height - h) / 2, width: w, height: h };
}
