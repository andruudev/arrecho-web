export type PinPreset = {
  id: string;
  name: string;
  symbol: string;
  description: string;
  counts: Record<string, number>;
};
export const pinPresets: PinPreset[] = [
  {
    id: 'solcito',
    name: 'Un solcito de plan',
    symbol: '✿ ☀ ★',
    description: 'Flor, sol y estrella. Para salir con buena vibra.',
    counts: { sol: 1, flor: 1, estrella: 1 },
  },
  {
    id: 'buena-vibra',
    name: 'Full luz',
    symbol: '☀ ☀ ★',
    description: 'Dos soles y una estrella. Que se note tu brillo.',
    counts: { sol: 2, estrella: 1 },
  },
  {
    id: 'de-pana',
    name: 'Entre panas',
    symbol: 'BACÁN ↗',
    description: 'Bacán, De ley y Ñaño. Bien de nuestra gente.',
    counts: { 'pin-bacan': 1, 'pin-de-ley': 1, 'pin-nano': 1 },
  },
];
