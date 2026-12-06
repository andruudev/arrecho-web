// Shared by the static UI and the trusted order API.
export const personalizationLimits = { tote: 48, pin: 14, maxPins: 12 };
export function normalizePhrase(value) {
  return typeof value === 'string'
    ? value
        .normalize('NFC')
        .replace(/[\u0000-\u001f\u007f]/g, ' ')
        .replace(/\s+/gu, ' ')
        .trim()
    : '';
}
export function phraseError(value, kind = 'tote') {
  if (typeof value !== 'string') return 'Escribe tu frase para continuar.';
  const text = normalizePhrase(value);
  if (!text) return 'Escribe tu frase para continuar.';
  if (text.length > personalizationLimits[kind])
    return `Tu frase puede tener hasta ${personalizationLimits[kind]} caracteres.`;
  return '';
}
