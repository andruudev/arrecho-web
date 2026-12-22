import { promotionConfig } from './promotions.mjs';
export type Tote = {
  id: string;
  name: string;
  phrase: string;
  color: string;
  price: number;
  compareAtPrice?: number;
  description: string;
  customizable?: boolean;
};
export type Product = {
  id: string;
  name: string;
  symbol: string;
  price: number;
  compareAtPrice?: number;
  description: string;
  customizable?: boolean;
};
export type ToteCombo = {
  id: string;
  name: string;
  toteId: string;
  presetId: string;
  counts: Record<string, number>;
  price: number;
  compareAtPrice: number;
  description: string;
};
export const totes: Tote[] = [
  {
    id: 'que-bestia',
    name: '¡Qué bestia!',
    phrase: '¡QUÉ\nBESTIA!',
    color: '#f45b32',
    price: 12,
    compareAtPrice: 16,
    description: 'Llegas y se nota. Así de simple.',
  },
  {
    id: 'chulla-vida',
    name: 'Chulla vida',
    phrase: 'CHULLA\nVIDA',
    color: '#45754c',
    price: 12,
    compareAtPrice: 16,
    description: 'Una sola vida. Mejor llenarla de planes.',
  },
  {
    id: 'de-ley',
    name: 'De ley',
    phrase: 'DE\nLEY.',
    color: '#6755a0',
    price: 12,
    compareAtPrice: 16,
    description: 'Sales ligero y vuelves con historia.',
  },
  {
    id: 'bacan',
    name: 'Bacán',
    phrase: 'QUÉ\nBACÁN',
    color: '#d27228',
    price: 12,
    compareAtPrice: 16,
    description: 'El plan improvisado que termina siendo el mejor.',
  },
  {
    id: 'achachay',
    name: '¡Achachay!',
    phrase: '¡ACHA\nCHAY!',
    color: '#537e92',
    price: 12,
    compareAtPrice: 16,
    description: 'Para la mañana helada y el cafecito que salva.',
  },
  {
    id: 'arrarray',
    name: '¡Arrarray!',
    phrase: '¡ARRA\nRRAY!',
    color: '#bd4434',
    price: 12,
    compareAtPrice: 16,
    description: 'Hay quien carga cosas. Tú cargas energía.',
  },
  {
    id: 'de-una',
    name: 'De una',
    phrase: 'DE\nUNA.',
    color: '#346b57',
    price: 12,
    compareAtPrice: 16,
    description: '¿Nos vamos? Tú ya estás en la puerta.',
  },
  {
    id: 'full-pilas',
    name: 'Full pilas',
    phrase: 'FULL\nPILAS',
    color: '#827333',
    price: 12,
    compareAtPrice: 16,
    description: 'De la U al camello, y del camello al plan.',
  },
  {
    id: 'ya-vuelvo',
    name: 'Ya vuelvo',
    phrase: 'YA\nVUELVO.',
    color: '#346b57',
    price: 12,
    compareAtPrice: 16,
    description: 'Saliste por un café y volviste con historia.',
  },
  {
    id: 'de-aqui-soy',
    name: 'De aquí soy',
    phrase: 'DE AQUÍ\nSOY.',
    color: '#d27228',
    price: 12,
    compareAtPrice: 16,
    description: 'De aquí, y se nota. Para todo el día.',
  },
  {
    id: 'sin-apuro',
    name: 'Sin apuro',
    phrase: 'SIN\nAPURO.',
    color: '#537e92',
    price: 12,
    compareAtPrice: 16,
    description: 'Para caminar tranquilo y conversar largo.',
  },
  {
    id: 'full-corazon',
    name: 'Full corazón',
    phrase: 'FULL\nCORAZÓN.',
    color: '#bd4434',
    price: 12,
    compareAtPrice: 16,
    description: 'Para ti, o para quien te alegra el día.',
  },
  {
    id: 'tu-frase',
    name: 'Tu diseño o frase',
    phrase: 'A TU\nMANERA',
    color: '#ef5933',
    price: 12,
    description: 'Tu imagen, tu frase, o las dos. Como la dirías tú.',
    customizable: true,
  },
];
export const pines: Product[] = [
  {
    id: 'sol',
    name: 'Sol de la mitad',
    symbol: '☀',
    price: 2,
    description: 'Un poco de sol de aquí, hecho con tapa recuperada.',
  },
  {
    id: 'flor',
    name: 'Flor del barrio',
    symbol: '✿',
    price: 2,
    description: 'Una tapa que decidió florecer.',
  },
  {
    id: 'estrella',
    name: 'Buena estrella',
    symbol: '★',
    price: 2,
    description: 'Un guiño de suerte para comerte el día.',
  },
  {
    id: 'pin-bacan',
    name: 'Bacán',
    symbol: 'BACÁN',
    price: 2,
    description: 'Chiquito, y con buena vibra.',
  },
  {
    id: 'pin-de-ley',
    name: 'De ley',
    symbol: 'DE LEY',
    price: 2,
    description: 'El que se va contigo a todos los planes.',
  },
  {
    id: 'pin-nano',
    name: 'Ñaño / ñaña',
    symbol: 'ÑAÑO',
    price: 2,
    description: 'Para ese ñaño o esa ñaña que ya es familia.',
  },
  {
    id: 'tu-pin',
    name: 'Tu pin, tu frase',
    symbol: 'TU VOZ',
    price: 2,
    description: 'Un nombre, una palabra o una indirecta bien puesta.',
    customizable: true,
  },
];
export const extras: Product[] = [
  {
    id: 'pack',
    name: 'Trío de pines reciclados',
    symbol: '✿ ☀ ★',
    price: 5,
    compareAtPrice: 6,
    description:
      'Pack de 3 pines (Sol, Flor y Estrella) hechos con tapas recuperadas.',
  },
  {
    id: 'sorpresa',
    name: 'Pack sorpresa del stand',
    symbol: '✦ ?',
    price: 5,
    compareAtPrice: 6,
    description:
      'Tres pines reciclados sorpresa elegidos por el equipo según stock.',
  },
  {
    id: 'llavero',
    name: 'Llavero circular',
    symbol: '◎',
    price: 3,
    compareAtPrice: 4,
    description: 'Una tapa plástica con nueva vida para cuidar tus llaves.',
  },
];
export const toteCombos: ToteCombo[] = [
  {
    id: 'combo-solcito',
    name: 'Combo ¡Qué bestia! + 3 pines',
    toteId: 'que-bestia',
    presetId: 'solcito',
    counts: { sol: 1, flor: 1, estrella: 1 },
    price: 17,
    compareAtPrice: 22,
    description:
      'Tote beige ¡Qué bestia! + pines Sol, Flor y Estrella listos para lucir.',
  },
  {
    id: 'combo-de-ley',
    name: 'Combo De ley + 3 pines',
    toteId: 'de-ley',
    presetId: 'de-ley',
    counts: { 'pin-de-ley': 1, 'pin-bacan': 1, sol: 1 },
    price: 17,
    compareAtPrice: 22,
    description:
      'Tote beige De ley + pines De ley, Bacán y Sol con descuento de combo.',
  },
  {
    id: 'combo-full-pilas',
    name: 'Combo Full pilas + 3 pines',
    toteId: 'full-pilas',
    presetId: 'full-fiesta',
    counts: { estrella: 1, 'pin-bacan': 1, flor: 1 },
    price: 17,
    compareAtPrice: 22,
    description:
      'Tote beige Full pilas + pines Estrella, Bacán y Flor listos para la U.',
  },
];
export const teamMembers = [
  {
    name: 'Giuliana Guamán',
    initials: 'GG',
    role: 'Cofundadora · Estrategia y Marca',
    bio: 'Cuida que cada frase suene a nosotros, no a un texto traducido.',
    tone: '#F97A01',
  },
  {
    name: 'Kristel Portilla',
    initials: 'KP',
    role: 'Cofundadora · Diseño y Circularidad',
    bio: 'Vuelve pines las tapas recuperadas y le pone cara a la colección.',
    tone: '#499B15',
  },
  {
    name: 'Jeyson Mueses',
    initials: 'JM',
    role: 'Cofundador · Producto y Experiencia',
    bio: 'Hace que pedir sea fácil: del diseño al WhatsApp, sin enredo.',
    tone: '#FDD269',
  },
];
export const paymentMethods = [
  'Tarjeta de crédito / débito',
  'DeUna',
  'Transferencia bancaria',
  'Efectivo',
];
export const impactMetrics = [
  { value: '240', label: 'tapas con nueva vida' },
  { value: '1.200', label: 'bolsas de un solo uso evitadas' },
  { value: '80', label: 'totes rodando por ahí' },
];
export const storeConfig = {
  whatsapp: import.meta.env?.PUBLIC_WHATSAPP_NUMBER ?? '593982847991',
  socials: {
    instagram: 'https://www.instagram.com/arrecho_ec',
    tiktok: 'https://www.tiktok.com/@arrecho_ec0',
  },
  shipping: 3,
  promotions: promotionConfig,
  comboPins: 3,
  comboDiscount: 1,
  stand: 'Stand Arrecho · ubicación por confirmar',
  capsForPin: 10,
  arUrl: '',
  metricsNote:
    'Metas ilustrativas del proyecto académico; no son resultados verificados.',
};

export type ProductDetails = {
  material: string;
  dimensions: string;
  care: string;
  preparation: string;
  photos: { src: string; alt: string }[];
};
/** Sustituir los campos pendientes y añadir fotos propias en public/productos/. */
export const productDetails: Record<string, ProductDetails> =
  Object.fromEntries(
    [...totes, ...extras].map((p) => [
      p.id,
      {
        material: totes.some((t) => t.id === p.id)
          ? 'Tela reutilizable; composición exacta por confirmar.'
          : 'Tapas plásticas recuperadas; componentes y acabados por confirmar.',
        dimensions: 'Medidas finales por confirmar con el equipo.',
        care: 'Consulta las indicaciones de cuidado del producto antes de lavarlo. Retira los pines de la tote.',
        preparation:
          'Tiempo de preparación por confirmar al realizar el pedido.',
        photos: [],
      },
    ]),
  );
