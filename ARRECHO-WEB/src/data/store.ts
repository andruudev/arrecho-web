import { promotionConfig } from './promotions.mjs';
export type Tote = {
  id: string;
  name: string;
  phrase: string;
  color: string;
  price: number;
  description: string;
  customizable?: boolean;
};
export type Product = {
  id: string;
  name: string;
  symbol: string;
  price: number;
  description: string;
  customizable?: boolean;
};
export const totes: Tote[] = [
  {
    id: 'que-bestia',
    name: '¡Qué bestia!',
    phrase: '¡QUÉ\nBESTIA!',
    color: '#f45b32',
    price: 12,
    description: 'Para los que no pasan desapercibidos.',
  },
  {
    id: 'chulla-vida',
    name: 'Chulla vida',
    phrase: 'CHULLA\nVIDA',
    color: '#45754c',
    price: 12,
    description: 'Una sola vida. Mil historias por cargar.',
  },
  {
    id: 'de-ley',
    name: 'De ley',
    phrase: 'DE\nLEY.',
    color: '#6755a0',
    price: 12,
    description: 'Para salir con lo justo y volver con una buena historia.',
  },
  {
    id: 'bacan',
    name: 'Bacán',
    phrase: 'QUÉ\nBACÁN',
    color: '#d27228',
    price: 12,
    description: 'Ese plan improvisado que termina siendo el mejor.',
  },
  {
    id: 'achachay',
    name: '¡Achachay!',
    phrase: '¡ACHA\nCHAY!',
    color: '#537e92',
    price: 12,
    description: 'Para las mañanas frías y los cafecitos que salvan.',
  },
  {
    id: 'arrarray',
    name: '¡Arrarray!',
    phrase: '¡ARRA\nRRAY!',
    color: '#bd4434',
    price: 12,
    description: 'Hay gente que lleva cosas. Tú llevas fuego.',
  },
  {
    id: 'de-una',
    name: 'De una',
    phrase: 'DE\nUNA.',
    color: '#346b57',
    price: 12,
    description: '¿Nos vamos? Tú ya tienes la tote lista.',
  },
  {
    id: 'full-pilas',
    name: 'Full pilas',
    phrase: 'FULL\nPILAS',
    color: '#827333',
    price: 12,
    description: 'De la U al camello y del camello al plan.',
  },
  {
    id: 'ya-vuelvo',
    name: 'Ya vuelvo',
    phrase: 'YA\nVUELVO.',
    color: '#346b57',
    price: 12,
    description: 'Saliste por un cafecito. Volviste con tremendo plan.',
  },
  {
    id: 'de-aqui-soy',
    name: 'De aquí soy',
    phrase: 'DE AQUÍ\nSOY.',
    color: '#d27228',
    price: 12,
    description: 'Un poquito de orgullo, un montón de historias por llevar.',
  },
  {
    id: 'sin-apuro',
    name: 'Sin apuro',
    phrase: 'SIN\nAPURO.',
    color: '#537e92',
    price: 12,
    description: 'Para caminar bonito, conversar largo y llegar con ganas.',
  },
  {
    id: 'full-corazon',
    name: 'Full corazón',
    phrase: 'FULL\nCORAZÓN.',
    color: '#bd4434',
    price: 12,
    description: 'Llévala tú o regálasela a quien te alegra los días.',
  },
  {
    id: 'tu-frase',
    name: 'Tu propia frase',
    phrase: 'A TU\nMANERA',
    color: '#ef5933',
    price: 12,
    description:
      'Tu ocurrencia, tu frase de siempre o ese chiste que solo ustedes entienden.',
    customizable: true,
  },
];
export const pines: Product[] = [
  {
    id: 'sol',
    name: 'Sol de la mitad',
    symbol: '☀',
    price: 2,
    description: 'Un poquito de sol ecuatorial.',
  },
  {
    id: 'flor',
    name: 'Flor del barrio',
    symbol: '✿',
    price: 2,
    description: 'Cada tapa, una nueva forma de florecer.',
  },
  {
    id: 'estrella',
    name: 'Buena estrella',
    symbol: '★',
    price: 2,
    description: 'Un guiño de buena suerte para salir a comerte el mundo.',
  },
  {
    id: 'pin-bacan',
    name: 'Bacán',
    symbol: 'BACÁN',
    price: 2,
    description: 'Pequeño, pero con tremenda buena vibra.',
  },
  {
    id: 'pin-de-ley',
    name: 'De ley',
    symbol: 'DE LEY',
    price: 2,
    description: 'El que va contigo a todos los planes.',
  },
  {
    id: 'pin-nano',
    name: 'Ñaño / ñaña',
    symbol: 'ÑAÑO',
    price: 2,
    description: 'Un detalle para esa persona que ya es familia.',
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
    name: 'Trío de pines',
    symbol: '✿ ☀ ★',
    price: 5,
    description: 'Tres pines de tapas recuperadas para mezclar a tu manera.',
  },
  {
    id: 'sorpresa',
    name: 'Pack sorpresa del stand',
    symbol: '✦ ?',
    price: 5,
    description: 'Tres pines sorpresa. Colores sujetos a disponibilidad.',
  },
  {
    id: 'llavero',
    name: 'Llavero circular',
    symbol: '◎',
    price: 3,
    description: 'Una tapa con una nueva misión: cuidar tus llaves.',
  },
];
export const impactMetrics = [
  { value: '240', label: 'tapas con nueva vida' },
  { value: '1.200', label: 'bolsas de un solo uso evitadas' },
  { value: '80', label: 'totes rodando por ahí' },
];
export const storeConfig = {
  whatsapp: import.meta.env?.PUBLIC_WHATSAPP_NUMBER ?? '593982847991',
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
