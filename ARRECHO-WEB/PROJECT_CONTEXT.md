# Contexto de continuidad — ARRECHO

Actualizado: 22 de diciembre de 2026, zona America/Guayaquil. Este documento guarda el contexto funcional y técnico de la construcción de la tienda. No requiere conservar la conversación de Codex ni los adjuntos originales. Se complementa con `AGENTS.md` y `README.md`; verifica siempre el código y Git antes de actuar.

## 1. Proyecto, usuario y dirección creativa

Arrecho es una marca ecuatoriana de un proyecto académico de cierre de semestre de marketing. Vende tote bags reutilizables con frases ecuatorianas y pines desmontables hechos con tapas plásticas recuperadas. También hay packs de pines y un llavero circular. Opera en una feria/stand y mediante pedidos a domicilio.

El usuario quiere una tienda atractiva, vendible, humana y con un toque ecuatoriano: «bacán», «de una», «ñaño», «camello», sin saturar el texto ni volverlo una caricatura. El 6 de diciembre de 2026 proporcionó la paleta corporativa y pidió adaptar toda la web a ella. También ha pedido mejorar móvil/escritorio, aumentar la personalización y añadir interactividad con GSAP o similares. Prefiere avances concretos y autonomía en decisiones reversibles, con comprobación del resultado.

El brief inicial pedía Astro con arquitectura por islas, mínimo JS para celulares con datos móviles, personalizador, WhatsApp, catálogo, economía circular y una ruta preparada para WebAR. Las funciones posteriores ampliaron ese alcance sin convertir toda la web en una SPA.

Identidad vigente: verde `#499B15`, naranja `#F97A01`, amarillo `#FDD269` y crema `#FFF5A3`, proporcionados por el usuario. La interfaz usa una base crema aclarada `#FFFBED`, tinta `#202418`, superficies cálidas y verde suave derivados. Los cuatro colores originales aparecen en bloques de marca, acciones, vitrina y destacados. El texto pequeño usa verde oscuro `#30660F` o naranja oscuro `#A74700`; sobre los fondos naranja/verde se usa tinta oscura. Se conservan los colores propios de los estampados y las telas, independientes de la paleta de interfaz. Tipografías Barlow Condensed y DM Sans. Se sirven desde la propia web como WOFF2 mediante paquetes Fontsource, con `font-display: swap`: DM Sans variable y Barlow Condensed 700/800/900. Se precargan solo DM Sans y Barlow 800. Las licencias están en `public/fonts/`. No se consulta Google Fonts durante la visita. La política creativa es no fingir fotos reales, testimonios, escasez, descuentos de referencia ni métricas verificadas.

## 2. Ubicación, Git y despliegue

- La carpeta de la app es `ARRECHO-WEB/`; allí están `package.json`, `astro.config.mjs` y `vercel.json`.
- En el entorno original, la raíz de Git es el directorio padre `Marca-Emprendimiento/`. Verifica con `git rev-parse --show-toplevel`.
- Remoto histórico: `https://github.com/andruudev/arrecho-web.git`.
- URL pública conocida: `https://arrecho.vercel.app/`.
- El usuario publica con GitHub + Vercel. Muchos cambios de estas etapas pueden seguir locales y sin commit. No interpretar documentación como prueba de despliegue; revisar Git y Vercel cuando se solicite publicar.
- Para transferir el contexto a otra IA, pasa este archivo junto al repositorio. Un documento sin el código no conserva los cambios sin commit. Incluye archivos nuevos/no rastreados; excluye `node_modules`, `dist`, `.astro`, `.data` y `.env*` de cualquier copia que vayas a compartir.

## 3. Arquitectura y comandos

Astro con salida `static`, integración Preact, TypeScript estricto, CSS convencional y SVG ilustrativos. GSAP se importa dinámicamente. Backend Node con `pg` para Postgres y `node:sqlite` para desarrollo local. No hay SDK de Supabase, Supabase Auth, Tailwind, Three.js ni un framework de estado global. Consulta las versiones exactas en `package.json`/lockfile.

```sh
npm install
npm run setup   # solo si falta .env.local; no sobrescribe una existente
npm run api     # API local: 127.0.0.1:4322
npm run dev     # Astro: localhost:4321; proxy /api hacia 4322
npm run check   # formato + pruebas + astro check + build + presupuestos de assets
npm run perf    # informe sobre dist existente, sin recompilar
npm run format
npm run format:check
npm test
npm run build
```

Node mínimo: 22.23.4. Si un puerto ya está en uso, identifica su proceso antes de detenerlo. Los procesos y servidores temporales de una conversación no son parte del proyecto ni deben ser necesarios para continuar. Tampoco lo son los scripts de pruebas visuales escritos en `/tmp`.

Vercel compila con `npm run build`, publica `dist` y sirve `/api/*` mediante `api/index.js` y `server/vercel-handler.mjs`. No hay que cambiar Astro a SSR para activar pedidos. El Root Directory debe ser la carpeta que contiene el `package.json` de esta app, normalmente `ARRECHO-WEB` con la estructura actual.

## 4. Base de datos y configuración privada

El usuario empezó preguntando por Neon y después eligió Supabase. Se implementó compatibilidad con ambos mediante Postgres; la dirección actual es Supabase. Configuración del servidor:

- `DATABASE_URL`: URI Postgres del transaction pooler de Supabase, habitualmente puerto 6543. Tiene prioridad sobre `POSTGRES_URL`.
- `POSTGRES_URL`: alternativa compatible con otros proveedores.
- `ADMIN_PASSWORD`: contraseña privada de administración, mínimo 12 caracteres.
- `PUBLIC_ORIGIN`: origen HTTPS exacto de producción, por ejemplo la URL pública conocida.
- `PUBLIC_WHATSAPP_NUMBER`: opcional; valor público por defecto `593982847991` (número proporcionado por el usuario: +593982847991).
- Opciones locales: `DATABASE_PATH`, `API_PORT`, `API_HOST`. Leer `server/database.mjs` y `server/api.mjs` antes de cambiarlas.

No guardar valores secretos aquí. No hacen falta claves `anon`, `service_role` ni `NEXT_PUBLIC_*`. Las variables locales no se suben a Vercel con Git. La conexión real con Supabase debe comprobarse en el despliegue, sin publicar la URI ni desactivar validación TLS.

SQLite local reside por defecto en `.data/arrecho.sqlite`. Vercel rechaza arrancar sin Postgres: nunca utiliza una base efímera en `/tmp` como reemplazo. Cambiar de proveedor no migra datos. No eliminar ni reemplazar una base para resolver una configuración incompleta.

El arranque crea si faltan `inventory`, `orders`, `sessions`, `rate_limits`; incorpora nuevos SKU con stock cero y conserva existencias anteriores. En Postgres activa RLS sin políticas públicas: acceso del backend propietario, no del navegador. No añadir políticas públicas para pedidos o sesiones. Las transacciones de Postgres utilizan un bloqueo asesor; SQLite serializa operaciones y transacciones. Los cambios de esquema futuros requieren planificación, no borrar tablas.

## 5. Reglas comerciales vigentes

- USD. Tote base: $12; pin individual del personalizador: $2.
- Combo automático: descuento de $1 por tote con al menos 3 pines. Una tote + 3 pines suma $18 antes del combo y $17 después.
- Cupón activo `ISMAC`: 10% sobre productos después del combo, mínimo $20, ahorro máximo $5; nunca descuenta envío.
- Tela única disponible para totes: beige (`Crudo natural`); se retiró la variante negra del catálogo activo (`scripts/catalog.mjs` genera 23 SKU: 13 totes beige, 7 pines y 3 extras).
- Dúo de panas: $2 por cada dos totes, implementado pero desactivado. Si se activa junto al cupón, se elige el mejor ahorro adicional; cupón y dúo no se acumulan entre sí. El combo sí se suma al mejor ahorro adicional.
- Retiro en stand sin costo. Envío referencial de $3, con cobertura y tarifa final por confirmar antes del pago.
- Trío de pines y pack sorpresa: $5 cada uno. Llavero: $3. Son inventarios independientes; reservar un pack no descuenta tres pines sueltos.
- Frase de tote: máximo 48 caracteres; frase de pin: máximo 14. Máximo 12 pines por tote y 5 por diseño de pin. Las unidades de un pin personalizado de una misma mezcla comparten frase.
- Bolsa: máximo 50 líneas y 50 unidades por mezcla. Los pines se multiplican por la cantidad de totes al comprobar/reservar existencias.
- Se calculan precios en centavos. El backend ignora los precios/descuentos enviados por el cliente y vuelve a calcular desde el catálogo confiable.

Fuente de verdad de productos: `src/data/store.ts`. Hay 12 expresiones prediseñadas más una tote con frase propia, seis pines prediseñados más uno personalizado y tres extras. Las expresiones añadidas más recientemente son Ya vuelvo, De aquí soy, Sin apuro y Full corazón. `src/data/presets.ts` define tres combinaciones iniciales de pines.

`scripts/catalog.mjs` genera `server/catalog.json` al compilar o iniciar la API. No editar el JSON generado para cambiar precios. Reconstruir web y reiniciar/republicar API juntas cuando cambien productos, precios o reglas. Los diseños nuevos no son vendibles hasta cargar existencias reales en `/equipo`.

## 6. Rutas y funcionalidades terminadas

| Ruta             | Función                                                                                                                                                                      |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`              | Landing, vitrina interactiva GSAP/CSS, promociones, loop de frases, colección, circularidad, acceso a demo AR y canje de tapas.                                              |
| `/catalogo`      | Tarjetas estáticas + búsqueda sin distinguir tildes, filtros de tipo/personalización/stock, orden y corazones de favoritas. Filtros compartibles en URL.                     |
| `/producto/<id>` | Ficha, stock, FAQs, favorita, personalizar o añadir extra. Fotos reales pendientes: se muestran ilustraciones.                                                               |
| `/armar-tote`    | Expresión/tela/frase propia, presets, cantidades y frases de pines, arrastre/teclado y zonas, combo, favoritos y compartir.                                                  |
| `/carrito`       | Editar diseño, cantidades, extras sugeridos, cupón/progreso, entrega, validación, reserva, comprobante y WhatsApp.                                                           |
| `/favoritas`     | Productos y hasta 8 mezclas guardadas, edición, adición directa y recompra de la última selección.                                                                           |
| `/equipo`        | Acceso privado, últimos 500 pedidos, filtros, estados/pago manual, inventario, pocas unidades y CSV operativo.                                                               |
| `/ar`            | Probador de tote/pines con frases propias, arrastre, tamaño/giro, cámara opcional, captura PNG local y enlaces que conservan mezcla/encuadre. Sin seguimiento espacial real. |

El armador admite `?tote=<id>`, `?preset=<id>`, `?mix=<JSON validado>` y `?edit=<token de sesión>`. `mix` conserva frase, tela, pines y coordenadas. Las posiciones usan un lienzo de referencia de 270×300 y coordenadas limitadas a x=0..232, y=0..262. No romper la compatibilidad de enlaces o bolsas anteriores.

El canje de 10 tapas limpias por un pin se informa en la landing y debe confirmarse con el equipo; no hay un programa digital de puntos ni registro automático de canjes. Las métricas 240/1.200/80 están marcadas como metas ilustrativas académicas, no resultados auditados.

## 7. Flujo de compra y responsabilidades

1. Personalizar o elegir productos. Añadir a la bolsa consulta stock reciente, incluyendo lo que ya contiene. Si falla la consulta, puede prepararse la bolsa con disponibilidad pendiente.
2. Añadir/guardar/favorito NO reserva stock. `src/lib/shopping.ts` centraliza adiciones, recompra y edición. Una selección con faltantes no se añade parcialmente.
3. Checkout: retiro pide nombre/alias; domicilio requiere nombre, teléfono, dirección y referencia. La reserva final exige API disponible.
4. `POST /api/orders` valida origen, JSON, límites, cliente, artículos y cupón. Reserva todos los SKU dentro de una transacción y guarda el pedido. Los reintentos reutilizan una clave de idempotencia; una compra nueva usa una nueva.
5. El comprobante usa importes y artículos canónicos del servidor, descuenta solo las unidades pedidas de la bolsa y ofrece enviar WhatsApp. NO se envía el mensaje automáticamente. No hay pasarela de pago ni confirmación automática de cobro.
6. El equipo revisa la conversación y marca pago/estado manualmente. Estados: nuevo → confirmado → preparado → entregado; cancelación permitida antes de entregado. Cancelar devuelve stock una sola vez. Devoluciones monetarias se coordinan fuera de la web.

Importante: reservar ya aparta stock aunque el comprador no abra WhatsApp. Las reservas NO caducan automáticamente. Por ahora el equipo debe revisar/cancelar abandonadas. Es una prioridad futura, con cuidado para no liberar inventario de pedidos pagados/confirmados.

La edición guarda un snapshot en esa pestaña durante una hora. Reemplaza la mezcla con su cantidad original y solo si esa línea no cambió desde que se abrió la edición. No sobrescribir silenciosamente modificaciones de otra pestaña. Las bolsas nuevas guardan el diseño exacto; las anteriores recuperan posiciones a partir del texto que almacenaban.

## 8. Estado local y privacidad

| Clave                       | Almacenamiento / finalidad                                                                                                                           |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `arrecho-cart-v1`           | localStorage: bolsa.                                                                                                                                 |
| `arrecho-designs`           | localStorage: hasta 8 mezclas; conservar compatibilidad.                                                                                             |
| `arrecho-favorites-v1`      | localStorage: hasta 24 productos favoritos.                                                                                                          |
| `arrecho-last-mix-v1`       | localStorage: última selección, sin datos del cliente, contacto ni código/mensaje de pedido.                                                         |
| `arrecho-coupon`            | sessionStorage: código aplicado.                                                                                                                     |
| `arrecho-order-request`     | sessionStorage: digest/clave de reintento; se limpia tras una reserva exitosa.                                                                       |
| `arrecho-last-receipt-v1`   | sessionStorage: último resumen durante dos horas; INCLUYE datos de entrega en su texto. Se elimina al cerrar el resumen o al consultar uno vencido.  |
| `arrecho-order-history-v1`  | localStorage: hasta 10 pedidos confirmados recientes (código, fecha, entrega, artículos, totales y resumen) con opción manual para borrar historial. |
| `arrecho-cart-edit:<token>` | sessionStorage: snapshot de edición, válido durante una hora.                                                                                        |

Favoritos/bolsa no requieren cuenta ni se sincronizan entre dispositivos. Cerrar un resumen no cancela el pedido en base de datos. El CSV del panel contiene códigos, fechas, cantidades, estados e importes; excluye nombres, contactos, direcciones y frases. No es comprobante fiscal.

## 9. Mapa técnico para continuar rápido

- `src/data/store.ts`, `promotions.mjs`, `personalization.mjs`, `presets.ts`: catálogo y reglas.
- `src/data/order-message.mjs`, `order-status.mjs`: mensajes/estados compartidos por frontend y API.
- `src/lib/cart.ts`, `shopping.ts`, `design.ts`, `checkout.ts`, `saved.ts`: bolsa, edición, enlaces, comprobantes y favoritos. `design-geometry.ts` comparte coordenadas con AR sin importar las operaciones de bolsa.
- `src/lib/stock-store.ts`, `use-stock.ts`, `inventory.ts`: caché de 15 s, una petición en vuelo, actualización al volver a pestaña y antes de añadir; sin polling permanente.
- `src/components/checkout/`: CartLine, CouponField y OrderReceipt; `islands/Checkout.tsx` orquesta la reserva.
- `src/components/islands/Customizer.tsx`, `QuickAdd.tsx`, `SavedCollection.tsx`, `TeamPanel.tsx`: flujos interactivos.
- `src/components/interactive/HeroShowroom.astro`, `src/lib/showroom.ts`, `showroom-state.ts`, `src/styles/showroom.css`: vitrina de portada. SVG + profundidad CSS, cambio de expresión/tela, giro/destellos y enlace que conserva la selección. NO es Three.js ni un modelo 3D de producto real. No añade productos ni promete stock.
- `src/lib/motion-loader.ts`, `page-motion.ts`, `use-customizer-motion.ts`: un chunk GSAP diferido compartido; entradas, tarjetas y personalizador. No interceptar el scroll. Respetar movimiento reducido, navegación, pestaña oculta y limpieza.
- `src/components/static/Marquee.astro`: loop CSS con pausa y copias decorativas ocultas a lectores de pantalla.
- `src/components/static/ToteArt.astro`: ilustración SVG; la prop `uid` evita IDs de filtros duplicados cuando el mismo producto aparece varias veces.
- `server/app.mjs`: rutas, pedidos, inventario y coordinación de operaciones.
- `server/access.mjs`, `http.mjs`: autenticación/límites de intentos y protocolo JSON.
- `server/domain.mjs`: valida catálogo, cantidades y necesidades por SKU.
- `server/database.mjs`: adaptadores/serialización de SQLite y Postgres.
- `api/index.js`, `server/vercel-handler.mjs`, `vercel.json`: entrada serverless y rewrite.
- `src/lib/team.ts`: filtros operativos y CSV con protección de fórmulas.
- `src/lib/camera.ts`, `use-camera.ts`: sesión de cámara, cancelación, cambio de lente y limpieza al ocultar/cerrar la vista. `ar-state.ts` valida enlaces/encuadre; `ar-capture.ts` genera PNG local y solo se importa al pulsar captura. `src/components/ar/TotePreview.tsx` dibuja la mezcla como SVG.
- `src/styles/fonts.css`: fuentes locales; `src/styles/ar.css`: estilos exclusivos del probador; `scripts/performance.mjs`: presupuestos de assets por ruta sobre dist.

## 10. Seguridad y pruebas

La API exige origen permitido y JSON para escrituras, usa cookies HttpOnly/SameSite Strict (Secure en producción), sesiones de ocho horas y límites de intentos persistentes. ADMIN_PASSWORD no se envía al frontend. Cambiarla invalida sesiones anteriores. Los pedidos no tienen una consulta pública por código que exponga direcciones. Las actualizaciones manuales de stock comparan el valor esperado para detectar conflictos.

La etapa de la vitrina pasó 46 pruebas; la etapa de AR/performance añade pruebas de cámara, enlaces, recorte y encuadre. Consulta la última verificación de AR al final de este documento para los resultados vigentes. La última auditoría npm del mismo conjunto de dependencias no reportó vulnerabilidades conocidas. Se comprobó en navegador la selección de frase y tela, el giro, el enlace hacia el personalizador, teclado, pantallas de 320/390 px y escritorio, ausencia de desbordes y pausa al salir de pantalla. Las pruebas simulan movimiento reducido y fallo de la librería manteniendo operativos los selectores. Es evidencia local, no una garantía del despliegue o de ausencia de todos los fallos.

`npm run check` es la comprobación conjunta. Las pruebas cubren precios/cupones, validación de personalizaciones, stock agregado/reserva atómica, cancelaciones, sesiones entre reinicios, límites de login, cuerpos/rewrite de Vercel, RLS, bolsa/favoritos/recompra, edición concurrente y CSV. Las comprobaciones visuales anteriores usaron SQLite temporal y datos ficticios, sin modificar producción. Para UI revisar 320/390 px y escritorio, teclado, movimiento reducido y fallo opcional de GSAP. Si cambian archivos tras comprobar, repetir solo los controles pertinentes.

## 11. Pendientes reales y siguiente etapa recomendada

1. Publicar los cambios acumulados cuando el usuario lo pida. Comprobar en producción `/api/session` (JSON antes de login), `/equipo`, acceso a Supabase y stock. No asumir que el código local está desplegado.
2. Fotografías reales, medidas, materiales, preparación, ubicación/horario del stand, cobertura/tarifa de envío y condiciones comerciales/privacidad. `productDetails` contiene campos honestamente pendientes. No inventarlos.
3. Cargar stock real de nuevos diseños; por defecto cero. No cambiar existencias de producción para grabar demos o pruebas.
4. Diseñar vencimiento de reservas abandonadas con transacciones, idempotencia y reglas para pagos/confirmaciones. No añadir un simple temporizador del navegador que libere stock.
5. Analítica de conversión solo con una solución acordada y su tratamiento de privacidad; hoy no hay funnel real registrado. Evitar llamadas externas o píxeles por iniciativa propia.
6. Si se piden pagos en línea, definir proveedor, conciliación, seguridad y webhooks antes de marcar pedidos como pagados.
7. WebAR real requiere marcador/escena y assets finales. La demo de cámara actual no es reconocimiento espacial.
8. Las fuentes ya son locales y existe un presupuesto de assets por ruta. Medir LCP/INP/CLS en un móvil real y en producción antes de afirmar mejoras de tiempos. No añadir WebGL pesado ni convertir toda la landing a Preact.

## 12. Prompt para entregar a otra IA

> Continúa el proyecto Arrecho de este repositorio. Lee primero AGENTS.md, PROJECT_CONTEXT.md y README.md; revisa git status y el código actual sin descartar cambios sin commit. Es una tienda Astro/Preact con API Node, Supabase/Postgres en Vercel y compra por WhatsApp. Conserva la identidad visual y las reglas comerciales; usa datos de prueba aislados. Dime brevemente qué está listo, qué falta publicar y continúa mi siguiente petición. No necesitas reconstruir el proyecto desde cero ni volver a pedirme el contexto que ya está documentado aquí.

## 13. Última etapa: probador y rendimiento

El probador permite abrir la mezcla del personalizador con `mix`, moverla por arrastre o sliders de teclado, ajustar tamaño/giro, cambiar tela/frase y compartir la selección y el encuadre (`x`, `y`, `size`, `turn`). El enlace no contiene video ni captura y no reserva inventario. Se conserva el parámetro anterior `design`. `storeConfig.arUrl` sigue preparado para enlazar una escena WebAR HTTPS externa; actualmente está vacío.

La cámara se solicita solo al pulsar su botón, sin audio; evita aperturas duplicadas, permite cancelar y cambiar lente, libera streams que llegan tarde y detiene tracks al ocultar la pestaña, desconectarse la cámara, salir o desmontar. La captura exporta una imagen PNG de 1200×1500 procesada localmente, con recorte de cámara coherente con object-fit:cover y la ilustración. No hay tracking físico, modelo 3D real ni transmisión de cámara al servidor.

El flujo digital, arrastre, teclado, mezcla con pines y responsive de 320/390 px y escritorio se comprobaron en navegador. La acción alcanzó la generación de la captura, pero el permiso de descarga del navegador fue rechazado: no se validó el archivo descargado y no debe intentarse eludir esa decisión. Tampoco se utilizó una cámara física del usuario; el ciclo de permisos/streams se verifica con pruebas unitarias simuladas. La comprobación final de tipos, tests, build y presupuestos se ejecuta con `npm run check`.

Rendimiento: ya no hay dependencias de red de Google Fonts. `npm run perf` informa HTML/CSS/JS gzip estimado por ruta y fuentes precargadas; incluye todas las islas y dependencias estáticas, excluye módulos dinámicos como GSAP/captura. Límites: CSS 18 KiB gzip, JS estimado 60 KiB gzip y fuentes precargadas 60 KiB. No son Core Web Vitals ni mediciones de una conexión real. La última auditoría npm no reportó vulnerabilidades conocidas. No cambian las variables de Supabase, el esquema ni las reglas comerciales.

Verificación final de esta etapa: `npm run check` pasó con 54 pruebas, 23 páginas, cero errores/advertencias/hints de Astro y presupuestos de assets aprobados. Portada: HTML gzip 7,4 KiB, CSS gzip 13,5 KiB, JS estático/islas estimado 17,5 KiB; probador: CSS gzip 12,9 KiB y JS estimado 20,1 KiB. Las dos fuentes precargadas suman 58 KiB WOFF2; otros pesos de título solo se solicitan cuando se usan. Los valores de JS excluyen imports dinámicos y no equivalen a un tiempo de carga. La descarga PNG y una prueba con cámara física siguen pendientes de validación manual. Los cambios de esta etapa son locales hasta que se publiquen.

## 14. Última etapa: paleta corporativa

El usuario proporcionó una imagen con cuatro colores: verde `#499B15`, naranja `#F97A01`, amarillo `#FDD269` y crema `#FFF5A3`. Esta petición sustituye la paleta histórica crema/gris, naranja rojizo, verde oscuro y acentos morados de la interfaz. Los tokens compartidos están en `src/styles/global.css`; `showroom.css` y `ar.css` los reutilizan. Se mantienen tipografías, estructura, animaciones y reglas comerciales.

Distribución: fondo general crema aclarado, naranja en acciones y promociones, verde en títulos destacados/circularidad/estados activos, amarillo y crema en vitrina y bloques de apoyo. Las superficies suaves, tinta y tonos oscuros para texto son derivados para conservar legibilidad. Los botones naranja y verde llevan texto oscuro; los enlaces sobre bloques verdes conservan tinta oscura al pasar el cursor. Se actualizan favicon, color del navegador y colores explícitos de SVG/captura del probador. Los estampados de totes y colores de tela conservan sus valores de catálogo; no se altera precio, stock ni pedidos.

Verificación de esta etapa: `npm run check` aprobado (54 pruebas, 23 páginas, cero errores/advertencias/hints y presupuestos de assets aprobados). Revisión de navegador a 320/390 px y escritorio: portada, catálogo/filtros, ficha, personalizador/preset, favoritas, acceso al equipo y probador, sin desbordes en los tamaños comprobados. Se midieron pares de color del texto de interfaz y se revisó el foco de teclado; el texto decorativo de fondo de la vitrina está excluido, no es una auditoría completa de accesibilidad. Se probó añadir una mezcla y reservar por $17 con SQLite temporal e inventario ficticio, y se revisó el comprobante; no se envió WhatsApp ni se tocaron datos de producción. La cámara física y el archivo PNG descargado siguen pendientes de la etapa anterior. Cambios locales, sin publicar.

## 15. Stock para pruebas de compra

El usuario pidió existencias para probar todos los productos. `npm run api:demo` genera el catálogo y ejecuta `scripts/api-demo.mjs`: utiliza exclusivamente SQLite en `.data/compras-demo.sqlite`, con URL de Postgres desactivada explícitamente y sin usar la base habitual. Rechaza producción/Vercel, escucha solo en `127.0.0.1:4322`, permite escrituras desde `http://127.0.0.1:4321` y reutiliza `ADMIN_PASSWORD` local sin mostrarla. Cada inicio repone hasta un mínimo de 50 unidades por SKU, conservando cantidades superiores y todos los pedidos de prueba. Hay 36 SKU: 13 totes × 2 telas, 7 pines y 3 extras. No se cambian los ceros iniciales del catálogo ni el inventario real.

Se utiliza con `npm run dev` en otra terminal y la tienda en `http://127.0.0.1:4321`. No ejecutar a la vez `npm run api` y `npm run api:demo`; comparten puerto. La configuración `.env.local` existente no se modifica. Los pedidos de demo persisten en su propia base, ignorada por Git; usar datos ficticios y no enviar WhatsApp. Para volver al entorno habitual basta detener la API de demo e iniciar la API normal.

Verificación: la API de demo devuelve los 36 SKU con 50 unidades desde el proxy de Astro, tanto con localhost como con 127.0.0.1. En una base SQLite temporal distinta se reservó una compra con las 26 combinaciones de tote/tela, los 7 pines y los 3 extras: todos los SKU bajaron de 50 a 49, y cancelar devolvió todos a 50. No se dejaron estos pedidos en la base de demo ni se usó producción. `npm run check` aprobado: 54 pruebas, 23 páginas, cero errores/advertencias/hints y presupuestos aprobados. Se verificó además el rechazo de ejecución en producción y de orígenes externos; el proxy local acepta solicitudes de compra desde el origen de demo.

## 16. Logo oficial, UX de compra simplificada, tela beige única y cupón ISMAC

- Logo oficial: `public/logo-arrecho.png` sustituye el wordmark tipográfico en encabezado y pie de página (`src/layouts/BaseLayout.astro`), junto con `public/favicon.svg` alineado a la marca.
- Navegación: enlaces claros (`Inicio`, `Catálogo`, `Personalizar tote`, `Reciclaje`, `Mis pedidos`) en escritorio y menú hamburguesa accesible (`[data-menu-toggle]`, `#mobile-nav`) en pantallas menores o iguales a 900 px; el badge del carrito usa la etiqueta «Carrito» con icono.
- Portada: héroe directo que explica en segundos qué vende la tienda (tote bags beige personalizadas $12 + pines reciclados $2) y el flujo de compra en 3 pasos.
- Catálogo y reglas: se eliminó el color negro de las totes dejando únicamente `Crudo natural` (mostrado como Beige en interfaz) y se cambió el cupón de descuento de `DEUNA10` a `ISMAC` en `src/data/promotions.mjs`.
- Personalizador (`/armar-tote`): selector desplegable `<select>` para frases, acordeón compacto para pines uno por uno, presets rápidos, botón «Agregar al carrito» con pop-up de confirmación (`role="dialog"`) que aclara que el pedido aún no se envía, botón «Comprar ahora» hacia `/carrito` y pop-up de errores (`role="alertdialog"`).
- Carrito y pedidos (`/carrito`): acordeones para extras y cupón, explicación explícita del flujo de confirmación («Confirmar pedido y reservar» guarda el pedido y abre el paso de WhatsApp), pop-ups de validación/errores, comprobante en 2 pasos (`OrderReceipt.tsx`) y sección persistente «Mis pedidos realizados» (`arrecho-order-history-v1` en `localStorage`) con botón «Volver a pedir esto» y reenvío por WhatsApp aunque el usuario siga comprando.

Verificación de esta etapa: `npm run check` aprobado con 55 pruebas unitarias y de API, 23 páginas compiladas sin errores/advertencias/hints de Astro y presupuestos de assets dentro de los límites (portada CSS 14,3 KiB gzip, JS 17,6 KiB gzip; carrito y armador CSS 12,5 KiB gzip, JS 25,5 KiB gzip; fuentes 58,0 KiB). Cambios locales sin publicar.

## 17. Refactor a solo Supabase/Postgres, GSAP + Lenis, diseño propio, combos y copy ecuatoriano

- **Eliminación de SQLite:** `server/database.mjs` usa exclusivamente Postgres/Supabase (`pg` con `DATABASE_URL` o `POSTGRES_URL`); se eliminó `node:sqlite` y `DATABASE_PATH`. Para pruebas automáticas y `npm run api:demo`, `server/memory-db.mjs` provee un almacén aislado en memoria sin archivos `.sqlite`.
- **Stock inicial y reposición:** `server/app.mjs` inicializa nuevos SKU con `30` unidades, ejecuta una migración única (`app_meta` clave `initial_stock_v1`) para subir SKU en `0` a `30` en Supabase existente, y expone `POST /api/admin/restock` (botón «Subir todo el stock a mín. 30» en `/equipo`).
- **Tote personalizada con imagen y/o frase (`custom_images`):** El cliente puede elegir solo frase, solo imagen o frase + imagen en `Customizer.tsx`. Las imágenes se comprimen en navegador (<= 520 px, WebP/JPEG) y se guardan en Postgres (`custom_images`, RLS activo) vía `POST /api/images`, sirviéndose en `GET /api/images/:id` para vista previa, carrito y descarga directa en `/equipo` (`TeamPanel.tsx`). `vercel-handler.mjs` conserva query strings al reescribir rutas.
- **Catálogo, descuentos y combos:** Las 12 totes prediseñadas muestran precio referencial (`compareAtPrice: 16`, oferta `$12`), los packs muestran su ahorro (`compareAtPrice`), y se añade la sección `Combos Tote + 3 Pines Reciclados` (`toteCombos` en `store.ts` + `ComboAdd.tsx`). En `Customizer.tsx` paso 03, primero se listan los pines individuales (`$2 c/u`) y después los packs listos de 3 pines.
- **Sobre nosotros (`#nosotros`), pagos, datos y copy:** Sección con avatares e historia del proyecto escolar de marketing (Giuliana Guamán, Kristel Portilla y Jeyson Mueses). Lenguaje ecuatoriano natural y vendible en toda la tienda. En `/carrito`, el cupón `ISMAC` se muestra directo (sin acordeón), se exige WhatsApp también en retiro en stand, se incluyen términos y privacidad de datos con modal y aceptación, y se muestran métodos de pago (`Tarjeta de crédito / débito`, `DeUna`, `Transferencia bancaria`, `Efectivo`).
- **GSAP + Lenis y header móvil:** `motion-loader.ts` y `page-motion.ts` integran `lenis` + `gsap/ScrollTrigger` bajo carga diferida respetando `prefers-reduced-motion`. Header sticky glass con pills renovadas (`SavedBadge.tsx`, `CartBadge.tsx`) y botón/drawer editorial móvil.

## 18. Copy de portada sin precios

La portada vende en voz cercana y ecuatoriana (de ley, bacán, pana, yapa, chévere, camello, simón) sin listar montos: ni en el anuncio, ni en la vitrina, ni en las tarjetas, ni en las promos. El catálogo, el personalizador y el carrito siguen mostrando precios. El canje de tapas y las metas de impacto se mantienen como estaban: el canje se confirma por WhatsApp y las cifras siguen marcadas como metas ilustrativas.

## Nuevo estudio visual del armador

El armador `/armar-tote` presenta una entrada editorial con pasos Diseña/Combina/De una, tres tarjetas destacadas basadas en diseños existentes (¡Qué bestia!, Chulla vida y De una), una tarjeta de personalización propia y un selector estilizado que conserva acceso al catálogo completo. La personalización de imagen explica el uso del arte, ofrece estado de imagen lista y muestra una miniatura local en el bloque de carga. El flujo de archivo, compresión y almacenamiento del pedido se conserva; el archivo no se transmite antes de completar el pedido. Los estilos responden a móvil y reducen transiciones con `prefers-reduced-motion`. La verificación de esta etapa fue `npm run check`: 57 pruebas, `astro check`, build estático de 23 rutas y presupuestos aprobados. La inspección visual en navegador quedó pendiente porque no había servidor local abierto y no se inició uno usando la configuración local sin verificar el destino de la base.

## Dirección editorial y responsive de la portada

La portada ahora usa una composición tipográfica más grande, vitrina de producto tipo editorial, panel de métricas con vidrio translúcido y jerarquía responsive específica para escritorio, tablet y móvil. El bloque de colección reduce columnas progresivamente; AR y circularidad pasan a una sola columna en móvil; pasos y canje se reacomodan para evitar desbordes. GSAP/Lenis siguen cargándose de forma diferida: en escritorio se aplica parallax por capas a la vitrina y al panel de métricas, junto con entradas escalonadas y botones magnéticos. Se conserva el respeto a `prefers-reduced-motion` y se quitó la limpieza global de todos los ScrollTriggers para no afectar animaciones ajenas. El lenguaje de portada, barra superior, catálogo y descripciones dice «frases ecuatorianas». Revisar visualmente la portada a 390 px y escritorio cuando esté disponible un navegador local.

## Corrección del hero y bloque de promociones

El acento del texto “Y se nota” usa ahora el naranja corporativo exacto `#F97A01`, con fondo crema corporativo `#FFF5A3` para legibilidad. En inicio, el encabezado, explicación y enlace de promociones tienen una cuadrícula explícita de dos columnas; las tarjetas usan dos columnas equilibradas en escritorio y se apilan desde 760 px, con espacios y tipografía compactos en móvil. El presupuesto CSS de inicio admite hasta 18.5 KiB por estas reglas específicas; queda verificado en 18.4 KiB gzip. `npm run check`: 57 pruebas aprobadas, Astro sin errores, build de 23 rutas y presupuesto de rendimiento aprobado.

## Scrollytelling de marca inspirado en Suparoll

La portada incorpora `BrandStory.astro`: tres capítulos con escena SVG sticky que transiciona entre totes reales (catálogo) al avanzar o retroceder por el texto. El diseño usa solo verde `#499B15`, naranja `#F97A01`, amarillo `#FDD269`, crema `#FFF5A3` y tinta derivada, con grano suave y órbitas CSS. En móvil la vitrina se reduce y permanece visible encima del capítulo activo; con movimiento reducido el contenido no depende de la animación para aparecer. GSAP/ScrollTrigger sincroniza cambios de escena y Lenis mantiene su carga diferida. El presupuesto CSS de portada aumenta a 20.5 KiB por esta sección; las otras rutas conservan 18 KiB. Verificación: `npm run check` pasó con 57 pruebas, 23 rutas estáticas, presupuesto aprobado; preview de escritorio inspeccionado visualmente.

## Dirección visual extendida a rutas secundarias

Catálogo, favoritas, carrito, vista digital, fichas de producto, personalizador y panel del equipo comparten aperturas editoriales compactas con marca de sección y órbitas geométricas en la paleta corporativa. Las fichas revelan galería/contenido/FAQ con las entradas GSAP existentes; catálogo y favoritas reciben elevación sutil en tarjetas; producto y carrito usan paneles sticky solo en escritorio y vuelven al flujo normal en móvil. Los límites de CSS pasan a 20.5 KiB gzip para inicio, 19 KiB para `/ar` por estilos compartidos y 18 KiB para el resto.

## Ciclo del showroom y scroll en móvil

La vitrina de la portada rota automáticamente entre sus tres diseños cada 3 segundos mientras está visible, y hace un giro al completar cada vuelta por las frases. Al elegir un diseño o pedir el giro manual, el ciclo espera 9 segundos antes de reanudarse. Con `prefers-reduced-motion`, pestaña oculta o vitrina fuera de pantalla no se ejecuta el ciclo. Lenis/GSAP ticker queda limitado a escritorio con puntero fino; móvil conserva el scroll nativo y ScrollTrigger para la historia, reduciendo trabajo de animación constante en pantallas táctiles. La selección automática se excluye de anuncios `aria-live`; controles y enlace actualizan su estado normalmente.

La cabecera reduce sus separaciones hasta 320 px y el título/enlace de colección pasa a cuadrícula en tablet para evitar desbordes. En preview se comprobó la portada a 320, 390 y 858 px: `scrollWidth` coincide con el ancho útil en los tres tamaños, el enlace de colección queda dentro de su bloque y las frases cambian durante el ciclo. `npm run check` pasó con 57 pruebas, Astro sin errores, 23 rutas estáticas y presupuestos aprobados (CSS de portada 20.2 KiB gzip, JS estimado 19.3 KiB).

## Promos editoriales y movimiento ambiente

La sección de promociones lleva dos paneles de alto contraste en la paleta de marca: el combo destaca el ahorro por tote desde 3 pines; el cupón muestra 10%, ISMAC, mínimo de $20, tope de $5 y exclusión del envío, todos leídos desde configuración vigente. En la corrección de tablet, las tarjetas pasan a una columna hasta 900 px; las cifras usan menos compresión tipográfica y un interlineado más amplio para mantener legibles el ahorro y el porcentaje. La jerarquía toma ideas generales de la tipografía editorial y las vitrinas de producto de Baseline/Koesia sin replicar sus recursos. La tote del showroom ahora flota y sus ocho estrellas titilan con GSAP solo mientras la vitrina está activa; el giro conserva su propio momento. Movimiento reducido, pestaña oculta y salida de viewport limpian o detienen el ciclo. La portada se revisó a 320, 390 y 1280 px sin desbordamiento horizontal; las promos también pasan a una sola columna en tablet. `npm run check`: 57 pruebas, 23 rutas estáticas, CSS gzip 20.4 KiB en portada y 18.8 KiB en `/ar`, dentro de presupuesto.

En ajustes posteriores de la portada, la tarjeta de historia de marca queda rectangular en móvil (el arco se conserva en escritorio), la colección suma la frase “como pan caliente” y el titular principal gana interlineado y tracking para que el fondo crema de la segunda línea no tape las letras de la primera. En promociones, el ahorro del combo se expresa como “$1 de ahorro por tote” sin signo menos; el porcentaje del cupón usa DM Sans con separación clara y la etiqueta indica que ISMAC es código de descuento.

## Ajuste responsive del personalizador

En `/armar-tote`, la ilustración de la tote reducía el espacio superior del asa y podía cruzarse visualmente con la etiqueta de tela en móvil. Se reserva más altura para la vista previa y se limita el ancho de la tote a 230 px hasta 680 px. También se corrigió el fondo decorativo del constructor, que extendía el ancho de página con márgenes negativos. Vista comprobada a 320, 390, 709, 858 y 1280 px: sin desplazamiento horizontal ni imágenes rotas. `npm run check`: 57 pruebas, 23 rutas estáticas, Astro sin errores y presupuestos de rendimiento aprobados.

El CTA de “¿La frase es tuya? Mejor.” ahora separa texto y flecha en elementos propios. Hasta 680 px se presenta en una fila naranja de ancho completo debajo del texto, con el copy ajustable a dos líneas en 320 px. Vista revisada a 320, 390, 520, 680 y 709 px. `npm run check`: 57 pruebas, 23 rutas estáticas y presupuesto de CSS aprobado (20,5 KiB gzip para portada).

El CTA “Ver los pines” de `#tapas` tiene la misma estructura para móvil y tablet: texto y flecha separados, fila naranja completa hasta 760 px. La columna de texto puede contraerse sin forzar el ancho de la sección. Revisado a 320, 390, 520, 680 y 709 px, sin scroll horizontal. `npm run check`: 57 pruebas, 23 rutas estáticas y CSS de portada 20,4 KiB gzip.

La franja superior de precios/cupón se omite en `/` para que la portada abra directamente en la navegación; continúa en las rutas internas. Comprobado en el navegador: cero `.announcement` en inicio, una en catálogo. `npm run check` pasó con 57 pruebas, 23 rutas y presupuesto de portada 20,4 KiB gzip.

## Correcciones recientes — 22 de diciembre de 2026

- El personalizador comprueba la disponibilidad sumando la selección actual a lo que ya existe en la bolsa; así no permite iniciar una adición que exceda el stock y explica cuántas unidades hay y cuántas se necesitarían.
- Se añadieron al pie y al menú hamburguesa los enlaces oficiales de Instagram (`@arrecho_ec`) y TikTok (`@arrecho_ec0`) con iconos accesibles. Los enlaces viven en `storeConfig.socials`.
- Se ajustó el interlineado del titular principal para evitar que el fondo amarillo de “Y se nota.” tape la cola de la “q” de la línea anterior.
- El mensaje de WhatsApp del pedido ahora es compacto y visual: usa emojis, agrupa pines, muestra frases/imágenes solo si existen y conserva entrega, descuentos y total sin posiciones largas ni texto de relleno.
- La personalización de tote ahora usa una capa de arte editable: imagen o frase se pueden arrastrar, mover con teclado, escalar, girar y centrar. `customArt` se conserva en enlaces, guardados y ediciones; los diseños antiguos usan el centro por defecto. El SVG de `/ar` también dibuja la imagen subida.
- `/ar` ahora expone controles separados para la frase o imagen personalizada —posición, tamaño y giro— y conserva esos ajustes al compartir o continuar armando la tote.
