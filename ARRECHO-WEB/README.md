# Arrecho · tienda Astro

Tienda mobile-first con Astro, pequeñas islas Preact y API Node con SQLite local o Postgres en Vercel. Node >=22.23.4 requerido (Node 26 recomendado).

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

La web pública sigue siendo estática. La API Node guarda pedidos y reserva stock en transacciones. El panel `/equipo` exige sesión con cookie HttpOnly; sus endpoints no exponen pedidos sin autenticación. El precio se recalcula en servidor. Cancelar un pedido devuelve sus unidades una sola vez. Las existencias iniciales son **cero**: carga unidades reales antes de abrir ventas.

Para trabajar localmente (Node >=22.23.4):

```sh
npm install
npm run setup
npm run api   # dejar en una terminal
npm run dev   # otra terminal; /api se redirige al backend
```

`npm run setup` crea `.env.local` con una contraseña aleatoria sin sobrescribir una existente. Abre ese archivo localmente, copia `ADMIN_PASSWORD` y entra en `/equipo`. El archivo y `.data/` están excluidos de Git. La sesión dura 8 horas; cambiar ADMIN_PASSWORD invalida las sesiones, y reiniciar la API conserva el acceso hasta el vencimiento. No publiques la contraseña.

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

1. En el proyecto de Vercel, abre **Storage / Marketplace**, agrega una base **Neon Postgres** y conéctala al proyecto. Revisa el plan antes de aceptar. Usa una base separada para pruebas/Preview si también habilitas esos despliegues.
2. En **Settings → Environment Variables**, comprueba la variable **DATABASE_URL** que entrega la integración. Se admite **POSTGRES_URL** como alternativa. Usa la conexión agrupada/pooler del proveedor. No copies credenciales al código ni al chat.
3. Añade **ADMIN_PASSWORD** con una contraseña privada de al menos 12 caracteres y **PUBLIC_ORIGIN=https://arrecho.vercel.app** (o tu dominio definitivo). Habilita las variables para **Production**. Las variables de la máquina local no se suben con Git.
4. Sube los cambios de código a GitHub y vuelve a desplegar. En Vercel, Root Directory debe apuntar a la carpeta que contiene este `package.json` y `vercel.json` (`ARRECHO-WEB` si GitHub conserva esa subcarpeta). Build: `npm run build`; output: `dist`. El `vercel.json` incluye la función y sus rutas. No hay que publicar `.env.local` ni `.data/`.
5. Abre **https://arrecho.vercel.app/api/session**: debe responder JSON `{"authenticated":false}` antes del login. Si devuelve 503, el JSON indica si falta la base de datos o la contraseña; revisa los logs de la función para errores de conexión.
6. Entra a **https://arrecho.vercel.app/equipo** con ADMIN_PASSWORD y carga inventario real. El esquema se crea automáticamente sin borrar tablas ni registros; las unidades iniciales son cero.

El panel valida credenciales y usa sesiones guardadas en la misma base; los reinicios de funciones no borran sesiones. La limitación de intentos también se guarda en base de datos. Las reservas y cancelaciones usan transacciones; en Postgres se coordinan entre instancias. Cambiar ADMIN_PASSWORD invalida las sesiones anteriores.

En Vercel la API **nunca** usa SQLite en `/tmp` ni en el directorio del despliegue. Sin DATABASE_URL/POSTGRES_URL devuelve 503 con una explicación. La base SQLite local no se migra automáticamente: si ya tienes pedidos locales, conserva la copia y realiza una migración antes de abrir producción.

Las pruebas automáticas verifican el comportamiento con SQLite, el arranque de la función sin configuración, los cuerpos JSON ya procesados por Vercel y la persistencia de sesiones entre reinicios. La conexión Postgres real debe verificarse al conectar la base en Vercel; no se han utilizado credenciales de producción durante estas pruebas.

## Frases propias y nueva colección

- Ocho expresiones de tote y una tote con frase propia. En el armador hay seis diseños de pin y un pin personalizado.
- Tote personalizada: hasta 48 caracteres. Pin personalizado: hasta 14 caracteres; todas las unidades de ese diseño llevan la misma frase. Hasta 12 pines por tote, máximo 5 de cada diseño.
- Las frases se muestran en la vista previa, favoritos, enlaces compartidos, bolsa, panel de equipo y mensajes de WhatsApp. El servidor vuelve a validar el texto y calcula los precios desde el catálogo.
- Se mantienen los precios base existentes: tote $12, pin $2 y descuento de $1 desde tres pines. El acabado y el arte final se confirman con el equipo.
- Los nuevos SKU (incluidos `tu-frase:<tela>` y `tu-pin`) se incorporan al iniciar la API sin modificar los stocks existentes. Empiezan en cero: carga sus unidades reales en el panel antes de ofrecer reservas.
- El layout incluye vista previa fija en escritorio, columnas sin desbordes, controles táctiles y un acceso compacto a WhatsApp para no tapar la compra. La landing conserva únicamente la isla del badge.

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
