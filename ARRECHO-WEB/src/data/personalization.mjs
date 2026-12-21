// Shared by the static UI and the trusted order API.
export const personalizationLimits = {
  tote: 48,
  pin: 14,
  maxPins: 12,
  maxImageDataUrl: 350000,
};
export function normalizePhrase(value) {
  return typeof value === 'string'
    ? value
        .normalize('NFC')
        .replace(/[\u0000-\u001f\u007f]/g, ' ')
        .replace(/\s+/gu, ' ')
        .trim()
    : '';
}
export function isValidImageId(value) {
  return typeof value === 'string' && /^IMG-[A-F0-9]{16,24}$/.test(value);
}
export function phraseError(value, kind = 'tote') {
  if (typeof value !== 'string') return 'Escribe tu frase para continuar.';
  const text = normalizePhrase(value);
  if (!text) return 'Escribe tu frase para continuar.';
  if (text.length > personalizationLimits[kind])
    return `Tu frase puede tener hasta ${personalizationLimits[kind]} caracteres.`;
  return '';
}
export function customToteError({ customText, customImageId } = {}) {
  const text = normalizePhrase(customText);
  const hasImage = isValidImageId(customImageId);
  if (!text && !hasImage)
    return 'Escribe tu frase, sube tu diseño, o combina ambos.';
  if (text && text.length > personalizationLimits.tote)
    return `Tu frase puede tener hasta ${personalizationLimits.tote} caracteres.`;
  if (customImageId !== undefined && !hasImage)
    return 'La imagen personalizada no es válida. Vuelve a subirla.';
  return '';
}
