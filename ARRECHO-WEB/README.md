# Arrecho · tienda Astro

Tienda mobile-first con Astro, pequeñas islas Preact y API Node + SQLite. Node >=22.23.4 requerido (Node 26 recomendado).

## Estructura
- `src/data/store.ts`: modelos, productos, especificaciones y configuración pública.
- `src/lib/`: carrito local, precios, validación de diseños, enlaces WhatsApp y cliente de API.
- `src/components/static/`: ilustraciones SVG y enlaces estáticos de WhatsApp.
- `src/components/islands/`: badge, personalizador, checkout, catálogo, disponibilidad y panel privado.
- `src/pages/`: inicio, catálogo, fichas, personalizador, carrito, AR y equipo.
- `server/`: API, reglas de pedidos e inventario SQLite, catálogo generado y pruebas.

La landing solo hidrata el badge; no carga cámara, panel ni personalizador. Las animaciones son CSS y respetan movimiento reducido. Se conserva el estilo crema, naranja y verde. Las fuentes usan `display=swap`; se pueden alojar localmente.

## Configuración comercial pendiente
- Número de compras configurado: +593 98 284 7991. Se puede sustituir con `PUBLIC_WHATSAPP_NUMBER` o en `storeConfig`.
- Faltan fotos y especificaciones definitivas: completa `productDetails` con información real.
- Confirmar ubicación/horarios del stand, precios, cobertura y tarifas de entrega.
- Sustituir metas de impacto ilustrativas por resultados verificados.
- El visor AR sigue siendo una superposición en cámara, sin reconocimiento del diseño. Configura `storeConfig.arUrl` y los marcadores en la escena final para WebAR con tracking.

## Comprobaciones

```sh
npm test
npm run build
```

Las pruebas incluyen API HTTP con base temporal, autenticación, stock y cancelaciones; necesitan permiso de puertos locales. El build genera las páginas públicas en `dist/`. `npm run preview` permite ver esas páginas, pero la API necesita el proxy del despliegue para funcionar; para probar la tienda completa usa `npm run api` y `npm run dev`.

## Pedidos e inventario persistentes (segunda etapa)

La web pública sigue siendo estática. La API Node + SQLite guarda pedidos y reserva stock en transacciones. El panel `/equipo` exige sesión con cookie HttpOnly; sus endpoints no exponen pedidos sin autenticación. El precio se recalcula en servidor. Cancelar un pedido devuelve sus unidades una sola vez. Las existencias iniciales son **cero**: carga unidades reales antes de abrir ventas.

Para trabajar localmente (Node >=22.23.4):

```sh
npm install
npm run setup
npm run api   # dejar en una terminal
npm run dev   # otra terminal; /api se redirige al backend
```

`npm run setup` crea `.env.local` con una contraseña aleatoria sin sobrescribir una existente. Abre ese archivo localmente, copia `ADMIN_PASSWORD` y entra en `/equipo`. El archivo y `.data/` están excluidos de Git. La sesión dura 8 horas; reiniciar la API invalida las sesiones. No publiques la contraseña.

1. En Inventario, introduce el stock disponible por diseño/tela, pin y pack ya armado.
2. Preparar el pedido en el checkout guarda los datos y reserva existencias, aunque el cliente no llegue a enviar el mensaje de WhatsApp. No marca el pago como realizado.
3. Revisa pedidos nuevos y confirma manualmente conversación y pago. Cambia nuevo → confirmado → preparado → entregado, o cancela para liberar unidades.
4. Las reservas no vencen automáticamente. Revisa y cancela pedidos abandonados desde el panel. Los pedidos cancelados pagados requieren gestionar cualquier devolución fuera de la web.
5. El panel muestra los últimos 500 pedidos, tiene búsqueda y filtros. Actualiza para ver cambios; las modificaciones de stock detectan conflictos concurrentes.

La disponibilidad pública sale de `/api/stock`. El catálogo del servidor se genera desde `src/data/store.ts` al ejecutar build o api. **Reinicia la API y reconstruye la web después de modificar precios/configuración.** Los packs se contabilizan como existencias independientes de los pines sueltos.

### Publicación con API

Publicar únicamente `dist/` conserva las páginas y enlaces directos de WhatsApp, pero **no activa pedidos, inventario ni panel**. Para esas funciones se necesita un proceso Node persistente, disco persistente para SQLite y un proxy que sirva `/api/*` desde el mismo dominio que la web. En producción configura `NODE_ENV=production`, `PUBLIC_ORIGIN` con el origen HTTPS exacto y una contraseña privada. El proxy debe preservar Host/Origin y dirigir `/api/` al proceso Node, sin cachearlo. Conserva `.data/` entre despliegues y realiza copias de seguridad con las herramientas de SQLite. No uses este archivo SQLite sobre almacenamiento efímero de una función serverless.

Antes de abrir ventas confirma políticas de privacidad/retención, condiciones de cambio, datos comerciales, ubicación y tarifa/cobertura. La API almacena nombre, contacto y dirección de los pedidos; el acceso requiere autenticación. No existe consulta pública de direcciones ni de pedidos por código.

### Fichas, fotos y combinaciones

Las fichas `/producto/<id>` incluyen material, medidas, cuidados, preparación y preguntas frecuentes. Los campos no confirmados están identificados como pendientes. Para fotos reales añade archivos propios en `public/productos/` y completa `productDetails[id].photos` con `{src:'/productos/archivo.webp',alt:'Descripción real de la foto'}`. Mientras no existan, se muestra una ilustración claramente identificada. No se generaron fotos ficticias del producto.

El personalizador permite arrastrar pines con límites o usar las flechas del teclado y elegir zonas. Guarda hasta 8 combinaciones en ese navegador y comparte enlaces que conservan diseño, tela, cantidades y posiciones. Las posiciones se incluyen en los pedidos. Los enlaces compartidos se validan antes de cargarlos.
