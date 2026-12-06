> **Continuidad para otra IA:** lee [AGENTS.md](AGENTS.md) y [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md). Allí están el contexto completo, las decisiones, el mapa del código y los pendientes.

# Arrecho · tienda Astro

Tienda mobile-first con Astro, pequeñas islas Preact y API Node con SQLite local o Postgres en Vercel. Node >=22.23.4 requerido (Node 26 recomendado).

## Estructura

- `src/data/store.ts`: modelos, productos, especificaciones y configuración pública.
- `src/lib/`: carrito local, precios, validación de diseños, enlaces WhatsApp y cliente de API.
- `src/components/static/`: ilustraciones SVG y enlaces estáticos de WhatsApp.
- `src/components/islands/`: badge, personalizador, checkout, catálogo, disponibilidad y panel privado.
- `src/pages/`: inicio, catálogo, fichas, personalizador, carrito, AR y equipo.
- `server/`: API, reglas de pedidos e inventario SQLite, catálogo generado y pruebas.

La landing solo hidrata el badge; no carga cámara, panel ni personalizador. Las transiciones básicas usan CSS; las interacciones avanzadas de portada, catálogo y armador cargan GSAP bajo demanda y respetan movimiento reducido. La interfaz usa la paleta corporativa: verde `#499B15`, naranja `#F97A01`, amarillo `#FDD269` y crema `#FFF5A3`, con tonos derivados para fondos y texto accesible. Los colores de estampados y telas se conservan. Las fuentes se sirven localmente con `font-display: swap`.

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

La web pública sigue siendo estática. La API Node guarda pedidos y reserva stock en transacciones. El panel `/equipo` exige sesión con cookie HttpOnly; sus endpoints no exponen pedidos sin autenticación. El precio se recalcula en servidor. Cancelar un pedido devuelve sus unidades una sola vez. Las existencias iniciales son **cero**: carga unidades reales antes de abrir ventas.

Para trabajar localmente (Node >=22.23.4):

```sh
npm install
npm run setup
npm run api   # dejar en una terminal
npm run dev   # otra terminal; /api se redirige al backend
```

`npm run setup` crea `.env.local` con una contraseña aleatoria sin sobrescribir una existente. Abre ese archivo localmente, copia `ADMIN_PASSWORD` y entra en `/equipo`. El archivo y `.data/` están excluidos de Git. La sesión dura 8 horas; cambiar ADMIN_PASSWORD invalida las sesiones, y reiniciar la API conserva el acceso hasta el vencimiento. No publiques la contraseña.

Para probar compras con todos los productos, ejecuta **`npm run api:demo` en lugar de `npm run api`**, junto a `npm run dev`, y abre **http://127.0.0.1:4321**. Para reservar, usa ese origen exacto (`http://127.0.0.1:4321`). Cada inicio carga al menos 50 unidades ficticias de los 36 SKU (cada tote/tela, pin y extra) en `.data/compras-demo.sqlite`. Esta base es independiente de la habitual: el comando ignora `DATABASE_URL`, `POSTGRES_URL` y `DATABASE_PATH`, solo escucha en la máquina local y rechaza ejecutarse en producción/Vercel. Conserva pedidos de prueba entre reinicios y no borra registros. Usa datos ficticios y no envíes el resumen a WhatsApp durante estas pruebas. `/equipo` usa la contraseña local existente. Para volver al inventario habitual, detén la API de demo e inicia `npm run api`. No ejecutes ambas API a la vez: comparten el puerto 4322.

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

## Desplegar el panel y la API en Vercel

El despliegue estático anterior no publicaba `server/api.mjs`: `/api/session` devolvía 404. La función `api/index.js` y las reglas de `vercel.json` ahora publican `/api/*` junto a Astro. No necesitas ejecutar `npm run api` en Vercel ni cambiar Astro a renderizado del lado del servidor.

1. Conecta una base Postgres persistente. La elección actual del proyecto es **Supabase**, con los pasos de «Usar Supabase en Vercel» más abajo; Neon también es compatible. Usa una base separada para pruebas/Preview si habilitas esos despliegues.
2. En **Settings → Environment Variables**, comprueba la variable **DATABASE_URL** que entrega la integración. Se admite **POSTGRES_URL** como alternativa. Usa la conexión agrupada/pooler del proveedor. No copies credenciales al código ni al chat.
3. Añade **ADMIN_PASSWORD** con una contraseña privada de al menos 12 caracteres y **PUBLIC_ORIGIN=https://arrecho.vercel.app** (o tu dominio definitivo). Habilita las variables para **Production**. Las variables de la máquina local no se suben con Git.
4. Sube los cambios de código a GitHub y vuelve a desplegar. En Vercel, Root Directory debe apuntar a la carpeta que contiene este `package.json` y `vercel.json` (`ARRECHO-WEB` si GitHub conserva esa subcarpeta). Build: `npm run build`; output: `dist`. El `vercel.json` incluye la función y sus rutas. No hay que publicar `.env.local` ni `.data/`.
5. Abre **https://arrecho.vercel.app/api/session**: debe responder JSON `{"authenticated":false}` antes del login. Si devuelve 503, el JSON indica si falta la base de datos o la contraseña; revisa los logs de la función para errores de conexión.
6. Entra a **https://arrecho.vercel.app/equipo** con ADMIN_PASSWORD y carga inventario real. El esquema se crea automáticamente sin borrar tablas ni registros; las unidades iniciales son cero.

El panel valida credenciales y usa sesiones guardadas en la misma base; los reinicios de funciones no borran sesiones. La limitación de intentos también se guarda en base de datos. Las reservas y cancelaciones usan transacciones; en Postgres se coordinan entre instancias. Cambiar ADMIN_PASSWORD invalida las sesiones anteriores.

En Vercel la API **nunca** usa SQLite en `/tmp` ni en el directorio del despliegue. Sin DATABASE_URL/POSTGRES_URL devuelve 503 con una explicación. La base SQLite local no se migra automáticamente: si ya tienes pedidos locales, conserva la copia y realiza una migración antes de abrir producción.

Las pruebas automáticas verifican el comportamiento con SQLite, el arranque de la función sin configuración, los cuerpos JSON ya procesados por Vercel y la persistencia de sesiones entre reinicios. La conexión Postgres real debe verificarse al conectar la base en Vercel; no se han utilizado credenciales de producción durante estas pruebas.

## Frases propias y nueva colección

- Doce expresiones de tote y una tote con frase propia. En el armador hay seis diseños de pin y un pin personalizado.
- Tote personalizada: hasta 48 caracteres. Pin personalizado: hasta 14 caracteres; todas las unidades de ese diseño llevan la misma frase. Hasta 12 pines por tote, máximo 5 de cada diseño.
- Las frases se muestran en la vista previa, favoritos, enlaces compartidos, bolsa, panel de equipo y mensajes de WhatsApp. El servidor vuelve a validar el texto y calcula los precios desde el catálogo.
- Se mantienen los precios base existentes: tote $12, pin $2 y descuento de $1 desde tres pines. El acabado y el arte final se confirman con el equipo.
- Los nuevos SKU (incluidos `tu-frase:<tela>` y `tu-pin`) se incorporan al iniciar la API sin modificar los stocks existentes. Empiezan en cero: carga sus unidades reales en el panel antes de ofrecer reservas.
- El layout incluye vista previa fija en escritorio, columnas sin desbordes, controles táctiles y un acceso compacto a WhatsApp para no tapar la compra. La landing conserva islas pequeñas de bolsa/favoritas y una vitrina progresiva en Astro; no se hidrata la página completa.

Después de subir estos cambios, vuelve a desplegar web **y API** juntas. En local, reinicia `npm run api` para que tome la colección y la validación nuevas. Los pedidos y las combinaciones anteriores siguen siendo compatibles.

## Usar Supabase en Vercel

La API también admite Supabase Postgres con el controlador `pg` existente. No requiere cambiar el frontend ni instalar el SDK de Supabase.

1. Crea el proyecto en Supabase y conserva su contraseña de base de datos.
2. Abre **Connect → Transaction pooler → URI**. Copia la conexión completa del pooler (puerto 6543); si contiene `[YOUR-PASSWORD]`, sustitúyelo por la contraseña de la base con codificación URL para caracteres especiales. No copies un comando `psql` ni la URL HTTPS del proyecto.
3. Guarda esa URI como **DATABASE_URL** en Vercel, para **Production**. Si ya existía DATABASE_URL de Neon, reemplaza su valor con el de Supabase. DATABASE_URL tiene prioridad sobre POSTGRES_URL. No uses prefijos PUBLIC_.
4. Conserva **ADMIN_PASSWORD** y **PUBLIC_ORIGIN=https://arrecho.vercel.app**. La contraseña del panel y la de la base son independientes.
5. Sube estos cambios y redepliega. Abre `/api/session` y después `/equipo`. El backend crea las tablas y habilita Row Level Security sin políticas públicas: el rol propietario de la conexión del backend puede gestionarlas, mientras que los clientes de la Data API no obtienen acceso mediante las claves públicas. No añadas políticas públicas a pedidos ni sesiones.

No hacen falta la `anon key`, la `service_role key` ni Supabase Auth para el flujo actual. El panel conserva su autenticación existente. Si utilizas un rol Postgres personalizado en lugar del propietario del proyecto, necesitará los permisos de creación/administración de estas tablas y acceso compatible con RLS.

La conexión real y el certificado SSL se deben comprobar al configurar el proyecto; no se desactiva la validación de certificados en el código. No se migra automáticamente ningún dato que ya exista en Neon o SQLite: cambiar DATABASE_URL apunta a una base distinta.

## Búsqueda y disponibilidad

El catálogo mantiene sus tarjetas estáticas y añade una isla ligera para buscar sin distinguir tildes/mayúsculas, filtrar por totes, extras y diseños personalizables, ordenar cada categoría por precio/nombre y mostrar solo productos con stock. La búsqueda incluye el nombre, la descripción y la expresión de la tote. Los filtros se guardan en la URL (`q`, `tipo`, `orden`, `stock`) y pueden compartirse. Sin JavaScript se conserva la colección completa.

La disponibilidad se comparte entre islas mediante una única petición en curso. La caché dura 15 segundos para evitar peticiones repetidas; se actualiza al volver a la pestaña, al reintentar y antes de añadir productos a la bolsa. No hay polling continuo. Si una consulta falla o falta un SKU, se informa como disponibilidad pendiente; no se inventan existencias.

El armador avisa de telas y pines agotados. Antes de añadir una combinación se suman las unidades que ya están en la bolsa, incluyendo pines compartidos por diferentes totes. Los extras hacen la misma comprobación. Se pueden seguir guardando/compartiendo diseños y consultando por WhatsApp. Si la conexión de stock falla se permite preparar la bolsa con disponibilidad pendiente: la reserva final siempre requiere la API y sus transacciones de inventario. Añadir a la bolsa no reserva stock.

Estas mejoras no requieren variables nuevas ni cambios de esquema en Supabase. Publica el código y redepliega Vercel para activarlas. Las existencias siguen gestionándose en `/equipo`.

## Interacciones GSAP

- Portada: vitrina SVG con profundidad CSS, cambio de frase/tela, giro y destellos a petición. La selección se conserva al abrir el personalizador. Las flechas de los CTA acompañan el foco y el hover.
- Portada y catálogo: entradas suaves al aparecer las secciones/tarjetas en pantalla. Se usa IntersectionObserver y GSAP, sin ScrollTrigger ni scroll forzado.
- Armador: respuesta al cambiar expresión o tela, aparición de pines nuevos y un acento al activar el combo. Editar la frase no dispara animaciones por cada tecla; las animaciones de pin se interrumpen al arrastrarlo.
- GSAP es un chunk compartido que se importa dinámicamente. En páginas estáticas se espera al tiempo libre del navegador o a la primera interacción; el armador lo solicita cuando entra en pantalla. Carrito, panel y AR no cargan el script de estas interacciones.
- Con `prefers-reduced-motion: reduce` no se solicita GSAP. Si cambia la preferencia, se revierten los estilos y se detienen los efectos. El contenido permanece visible si el módulo no carga.
- Se limpian observadores, listeners y animaciones al desmontar o navegar. La portada sigue renderizada en Astro, con badges pequeños de bolsa y favoritas, la vitrina progresiva y scripts de interacción aislados.

## Promociones y compra renovada

La campaña pública se edita en `src/data/promotions.mjs`. Inicialmente está activo **DEUNA10**, un 10% de descuento desde $20 en productos **después del combo**, con un máximo de $5. Se mantiene el combo automático de $1 por tote con al menos tres pines. La alternativa Dúo de panas ($2 por cada dos totes) está preparada pero desactivada; si se habilitan ambas, el cálculo elige la mejor promoción adicional y nunca suma cupón + dúo. El combo sí se acumula con esa mejor promoción. No hay fechas, contadores de urgencia ni descuentos de referencia ficticios.

El carrito y el servidor comparten `quoteOrder`, con cálculos en centavos. El servidor vuelve a calcular precios y promociones con el catálogo confiable, rechaza códigos inválidos o sin mínimo antes de reservar stock y guarda el desglose en el JSON del pedido. El resumen de WhatsApp utiliza esos importes. No se necesita una migración de tablas: los pedidos antiguos conservan sus precios y descuentos guardados.

La nueva compra incluye miniaturas ilustrativas, detalles desplegables de pines, campo de cupón, desglose de ahorro, opciones de entrega y recomendaciones de extras. Al guardar un pedido se descuentan sus cantidades de la bolsa local, conservando adiciones simultáneas. El resumen final muestra el código, el total y el botón de WhatsApp. Guardar un pedido todavía no confirma pago ni entrega.

El último resumen (incluido el texto con datos de entrega) se guarda en `sessionStorage` para recuperarlo en esa pestaña durante dos horas. Puede quitarse con el botón de cerrar resumen; hacerlo no cancela el pedido de la base de datos. Los resúmenes vencidos se eliminan al consultar su recuperación. La recuperación del resumen no vuelve a reservar stock ni crea un pedido nuevo.

La franja de expresiones es un loop CSS continuo con dos grupos idénticos. Tiene un botón de pausa/reanudación, pausa al pasar el mouse en equipos compatibles y se presenta sin animación con movimiento reducido. Las copias visuales están ocultas para lectores de pantalla, que reciben una única lista de frases.

Publica **web y API juntas** después de modificar las promociones, ya que `server/catalog.json` se genera al compilar. En local reinicia `npm run api`. No hacen falta nuevas variables de entorno en Vercel ni cambios en Supabase.

## Favoritas y recompra

`/favoritas` reúne los productos guardados desde el catálogo y las fichas, además de las mezclas del personalizador. El corazón del encabezado muestra el total y se actualiza entre islas y pestañas. Se conservan hasta 24 productos y 8 mezclas en `localStorage`; las mezclas anteriores de `arrecho-designs` siguen funcionando. No requieren cuenta ni se sincronizan entre dispositivos.

Las mezclas guardadas pueden editarse en el personalizador o añadirse directamente a la bolsa. `src/lib/shopping.ts` reconstruye cada producto desde el catálogo actual, conserva las frases y posiciones de los pines y comprueba el stock agregado con lo que ya está en la bolsa. Si falta una unidad, no añade parcialmente la selección. El servidor sigue siendo la autoridad al reservar. Si no se puede consultar el stock, se indica que se confirmará al reservar.

Después de una reserva exitosa se guarda la última selección de productos, con cantidades, frases y posiciones, en `arrecho-last-mix-v1`. Se excluyen nombre del cliente, contacto, dirección, código y mensaje del pedido. En Favoritas se puede volver a añadir con precios y promociones actuales (sin reutilizar cupones) o quitar con «Olvidar esta mezcla». Esta selección permanece hasta que se reemplace, se quite o se borre el almacenamiento del navegador. Añadir productos no crea pedidos ni cobra: siempre hay que revisar la bolsa y reservar de nuevo. No se necesitan nuevas variables ni migraciones de base de datos.

## Mantenimiento y revisión de la tienda

Esta revisión añade cuatro expresiones (Ya vuelvo, De aquí soy, Sin apuro y Full corazón), combinaciones iniciales de pines en `src/data/presets.ts`, edición de totes desde la bolsa, descubrimiento del cupón activo y herramientas de operación para el equipo. Los diseños nuevos se crean con stock cero; carga sus existencias reales en `/equipo` después de desplegar. No se incrementan existencias automáticamente.

### Organización del código

- `src/components/checkout/`: presentación de productos editables, cupón y resumen del pedido, separados del flujo de reserva.
- `src/lib/shopping.ts`: añadir, recuperar y editar selecciones con validación de cantidades y stock agregado. QuickAdd, Favoritas y el personalizador utilizan el mismo flujo.
- `src/data/order-message.mjs` y `order-status.mjs`: mensajes y transiciones compartidos entre la tienda y el servidor.
- `server/http.mjs`: respuestas JSON y límites/validación del cuerpo de solicitudes.
- `server/access.mjs`: autenticación, comprobación de sesiones y límites de intentos persistentes.
- `src/lib/team.ts`: filtros operativos y exportación CSV sin nombres, contactos, direcciones ni frases personalizadas. Las celdas CSV se protegen frente a interpretación como fórmulas.

El código de la aplicación, API, pruebas y estilos está formateado con Prettier y el plugin oficial de Astro. `npm run format` aplica el formato; `npm run format:check` lo comprueba. `npm run check` comprueba formato, ejecuta las pruebas y compila la tienda con la comprobación de tipos de Astro. Se excluyen credenciales, dependencias, archivos generados, medios y bases locales.

### Comportamiento comprobado

La edición conserva cantidad, frase, tela y coordenadas de pines. Los productos nuevos guardan los datos del diseño para editar con precisión; las bolsas anteriores recuperan las posiciones desde el texto disponible. La edición se guarda en esa pestaña durante una hora y solo reemplaza la línea original si no ha cambiado: evita sobrescribir cambios de otra pestaña. Si hay un faltante de stock, no se cambia la bolsa. Los límites de 50 unidades por mezcla y 50 líneas se comprueban al escribirla.

El panel permite buscar inventario por nombre/tela, filtrar agotados o pocas unidades (1–3) y filtrar pedidos por pago manual. El reporte CSV respeta los filtros sobre los últimos 500 pedidos cargados; es un reporte operativo, no un comprobante fiscal. Las cifras corresponden a ese conjunto, no a toda la historia de ventas.

Las pruebas cubren sesiones, cuerpos de Vercel, protección de origen y acceso, límites de intentos, reserva atómica, reintentos, devolución de stock al cancelar, precios confiables, personalizaciones, cupones, favoritos, recompra, edición concurrente y CSV. La revisión de navegador utiliza SQLite temporal e inventario ficticio, sin modificar pedidos ni existencias de producción. La auditoría de dependencias no reportó vulnerabilidades conocidas durante esta revisión.

### Publicación

Despliega web y API juntas. No hay nuevas variables de entorno ni migraciones de pedidos. En local reinicia `npm run api` para registrar los nuevos productos. En producción se registran al inicializar la API; después configura el stock real desde el panel. La revisión local no sustituye la comprobación del despliegue y de la conexión real con Supabase. Antes de vender, completa los campos comerciales que siguen pendientes en la configuración: ubicación/horario del stand, materiales, medidas, preparación y cobertura/tarifa de envío.

## Vitrina interactiva de portada y continuidad

`HeroShowroom.astro` conserva HTML/SVG estáticos como base y activa selectores de frase/tela con un custom element ligero. `showroom.ts` solicita el chunk GSAP compartido solo cuando está en pantalla y no hay preferencia de movimiento reducido. La animación no controla precios ni reservas. El enlace «Armar este diseño» lleva un `mix` validable por el personalizador con la expresión y tela elegidas, sin añadir pines ni productos a la bolsa. Las ilustraciones de pines en portada son decorativas.

La respuesta al cursor usa profundidad CSS; «Dale una vuelta» ejecuta una animación finita con giro, pines y destellos. No se añade Three.js, un canvas continuo ni scroll forzado. Los selectores siguen funcionando si GSAP falla; con movimiento reducido no se pide esa librería desde la vitrina y se oculta el botón de giro. Se revierten efectos cuando la vitrina sale de pantalla, se oculta la pestaña o se desmonta. Los lectores de pantalla reciben la selección actual y los controles tienen estado y foco de teclado.

`PROJECT_CONTEXT.md` es el contexto portable y `AGENTS.md` la entrada para agentes. Al pasar el proyecto a otro modelo, comparte también el código y los archivos nuevos/sin commit. No incluyas credenciales, datos de clientes ni bases locales. Las notas no sustituyen un commit o una copia del repositorio.

## Probador digital y optimización de carga

Desde una ficha o el personalizador puedes abrir `/ar` con tu mezcla completa. Ahora muestra tote, frases y pines; permite arrastrar o ajustar con sliders, cambiar tela y guardar una captura PNG local. Los enlaces compartidos conservan selección y encuadre. La cámara es opcional, no pide audio y se detiene al ocultar/cerrar la vista. Cancelar una apertura invalida su resultado aunque el permiso llegue tarde. Se mantienen la vista sin cámara y el enlace opcional `storeConfig.arUrl` hacia una escena WebAR HTTPS. Sigue siendo una superposición ilustrativa sin reconocimiento del producto ni seguimiento de superficies.

Las fuentes se sirven localmente desde paquetes Fontsource (WOFF2, `font-display: swap`) y se precargan las dos caras principales; no hay consultas a Google Fonts. Las licencias se publican bajo `/fonts/`. Cámara, geometría y captura están separados del componente; el código de exportación PNG se carga solo al pedir una captura. Los estilos del probador solo se incluyen en su ruta.

`npm run check` comprueba formato, pruebas, tipos/build y los presupuestos de assets. `npm run perf` analiza un `dist` ya construido: informa HTML/CSS/JS gzip y fuentes precargadas con límites por ruta; no mide tiempos reales de móvil ni LCP/INP/CLS. Se incluyen estilos inline en el presupuesto de CSS. Las dependencias dinámicas (GSAP y captura) no cuentan como JS inicial.

La vista digital y los enlaces se revisaron en móvil/escritorio, con frases/pines y teclado. La comprobación del archivo PNG descargado quedó pendiente porque se rechazó el permiso de descarga en el navegador de pruebas. No se usó cámara física: se probaron cancelaciones, errores, cambios de lente y limpieza con streams simulados.

Última verificación de la etapa AR/performance: 54 pruebas aprobadas, build de 23 páginas sin errores/advertencias/hints y presupuestos aprobados. No se han medido Core Web Vitals en producción. No se cambió la conexión con Supabase ni se crearon pedidos de producción.
