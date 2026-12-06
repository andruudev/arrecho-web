# Arrecho · tienda Astro

Tienda estática mobile-first con Astro y pequeñas islas Preact. Node >=22.23.4 requerido (Node 26 recomendado).

```sh
npm install
npm run dev
npm test
npm run build
npm run preview
```

## Estructura
- `src/data/store.ts`: modelos, totes, pines, extras, metas ilustrativas y configuración.
- `src/lib/cart.ts`: persistencia local, eventos entre islas, precios, combo y pedidos.
- `src/components/static/ToteArt.astro`: ilustraciones SVG renderizadas en servidor.
- `src/layouts/BaseLayout.astro`: metadatos, navegación y footer estáticos.
- `src/pages/`: inicio, armar-tote, catálogo, AR y carrito.
- `src/components/islands/`: badge (`client:load`), personalizador (`client:load`), checkout (`client:load`), AR (`client:load`) y acciones de catálogo (`client:visible`).

La landing solo hidrata el badge. No carga módulos de cámara o personalizador. Tipografías de Google con `display=swap` y alternativas del sistema; se pueden alojar localmente para eliminar esa petición externa.

## Datos finales pendientes
1. WhatsApp de compras configurado: `+593 98 284 7991`. Se puede cambiar en `src/data/store.ts` o con `PUBLIC_WHATSAPP_NUMBER` (ver `.env.example`). Recompilar después de cambiarlo. Si está vacío o es inválido, no se generan enlaces sin destinatario.
2. Sustituir las ilustraciones SVG y el dibujo CSS del personalizador por imágenes finales optimizadas en `public/`. Actualizar ambas vistas para mantener consistencia.
3. Confirmar precios, tarifa/cobertura de entrega, ubicación del stand y canje de tapas en `store.ts`.
4. Reemplazar métricas ilustrativas con datos verificados.
5. Configurar `storeConfig.arUrl` con una escena WebAR externa y cargar allí los marcadores. El visor actual es una demo de superposición sobre cámara, sin reconocimiento ni tracking. Acepta `/ar?design=que-bestia`; el armador acepta `/armar-tote?tote=chulla-vida`.

## Despliegue
`npm run build` genera `dist/`, publicable en Vercel o Cloudflare Pages como sitio estático (build `npm run build`, output `dist`). Para GitHub Pages bajo subruta hay que configurar `site` y `base` en Astro y adaptar los enlaces absolutos a ese prefijo. HTTPS es necesario para cámara y portapapeles, salvo localhost.

No hay backend, pagos ni reserva de stock. Los pedidos se confirman manualmente. El carrito persiste en el navegador; los datos personales solo se incluyen en el resumen y WhatsApp al compartirlo.


## Compra por WhatsApp y movimiento
- Botón flotante estático en todas las rutas para consultar y comprar con el equipo.
- Enlaces de cada producto con nombre y precio en el catálogo.
- El personalizador permite comprar pasando al carrito; el resumen incluye pines, cantidades, combo, entrega y total. El cliente revisa el mensaje antes de abrir WhatsApp y enviarlo.
- Se abre un enlace `wa.me` compatible con WhatsApp móvil o web. El envío y el pago se coordinan en la conversación; abrir el enlace no confirma ni paga el pedido.
- Animaciones CSS de entrada, flotación breve del hero, interacción de botones, aparición de pines y actualización del badge. Sin librerías ni JavaScript de animación. Se desactivan con `prefers-reduced-motion`.
