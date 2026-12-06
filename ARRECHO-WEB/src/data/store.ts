export type Tote = { id: string; name: string; phrase: string; color: string; price: number; description: string };
export type Product = { id: string; name: string; symbol: string; price: number; description: string };
export const totes: Tote[] = [
 { id:'que-bestia', name:'¡Qué bestia!', phrase:'¡QUÉ\nBESTIA!', color:'#f45b32', price:12, description:'Para los que no pasan desapercibidos.' },
 { id:'chulla-vida', name:'Chulla vida', phrase:'CHULLA\nVIDA', color:'#45754c', price:12, description:'Una sola vida. Mil historias por cargar.' },
 { id:'de-ley', name:'De ley', phrase:'DE\nLEY.', color:'#6755a0', price:12, description:'Tu nueva compañera. De ley.' },
];
export const pines: Product[] = [
 {id:'sol',name:'Sol de la mitad',symbol:'☀',price:2,description:'Un poquito de sol ecuatorial.'},
 {id:'flor',name:'Flor del barrio',symbol:'✿',price:2,description:'Cada tapa, una nueva forma de florecer.'},
 {id:'estrella',name:'Buena estrella',symbol:'★',price:2,description:'Hecho para acompañar tus aventuras.'},
];
export const extras: Product[] = [
 {id:'pack',name:'Trío de pines',symbol:'✿ ☀ ★',price:5,description:'Tres pines de tapas recuperadas para mezclar a tu manera.'},
 {id:'sorpresa',name:'Pack sorpresa del stand',symbol:'✦ ?',price:5,description:'Tres pines sorpresa. Colores sujetos a disponibilidad.'},
 {id:'llavero',name:'Llavero circular',symbol:'◎',price:3,description:'Una tapa con una nueva misión: cuidar tus llaves.'},
];
export const impactMetrics = [{value:'240',label:'tapas con nueva vida'},{value:'1.200',label:'bolsas de un solo uso evitadas'},{value:'80',label:'totes rodando por ahí'}];
export const storeConfig = { whatsapp:import.meta.env?.PUBLIC_WHATSAPP_NUMBER ?? '593982847991', shipping:3, comboPins:3, comboDiscount:1, stand:'Stand Arrecho · ubicación por confirmar', capsForPin:10, arUrl:'', metricsNote:'Metas ilustrativas del proyecto académico; no son resultados verificados.' };

export type ProductDetails={material:string;dimensions:string;care:string;preparation:string;photos:{src:string;alt:string}[]};
/** Sustituir los campos pendientes y añadir fotos propias en public/productos/. */
export const productDetails:Record<string,ProductDetails>=Object.fromEntries([...totes,...extras].map(p=>[p.id,{
 material:totes.some(t=>t.id===p.id)?'Tela reutilizable; composición exacta por confirmar.':'Tapas plásticas recuperadas; componentes y acabados por confirmar.',
 dimensions:'Medidas finales por confirmar con el equipo.',
 care:'Consulta las indicaciones de cuidado del producto antes de lavarlo. Retira los pines de la tote.',
 preparation:'Tiempo de preparación por confirmar al realizar el pedido.',
 photos:[],
}]));
