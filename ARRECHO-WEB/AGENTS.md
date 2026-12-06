# Arrecho: guía de entrada para agentes

Lee primero [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md), después [README.md](README.md). El código actual y la petición más reciente del usuario prevalecen sobre notas históricas. Estos documentos permiten continuar sin la conversación original de Codex.

## Qué estás manteniendo

Tienda ecuatoriana de totes reutilizables y pines de tapas recuperadas. Astro estático + islas Preact; API Node separada, SQLite local y Postgres/Supabase en Vercel. Se reserva inventario en la API y se coordina pago/entrega por WhatsApp. No existe cobro en línea ni reconocimiento WebAR real.

## Reglas de trabajo

- Conserva la paleta corporativa (verde `#499B15`, naranja `#F97A01`, amarillo `#FDD269`, crema `#FFF5A3`), las tipografías y el tono cercano, ligeramente ecuatoriano. Prioriza conversión, responsive y datos móviles. No inventes existencias, fotografías, reseñas, urgencia ni resultados ambientales.
- Mantén Astro estático. Usa islas pequeñas donde haga falta estado. GSAP se carga de forma diferida; respeta movimiento reducido y limpia efectos/listeners. La vitrina es SVG + profundidad CSS, no un modelo WebGL.
- Precios/configuración: `src/data/store.ts`, `promotions.mjs`, `personalization.mjs`, `presets.ts`. `server/catalog.json` es generado: no lo edites como fuente primaria. Publica web y API juntas tras cambios de catálogo/reglas.
- Toda adición o edición de bolsa debe pasar por `src/lib/shopping.ts`. La API vuelve a validar productos, precios, cupones y stock. Añadir a la bolsa no reserva existencias.
- Revisa `git status` antes de editar. Hay trabajo acumulado de varias etapas que puede seguir sin commit. No descartes cambios ajenos, no hagas reset y no publiques/push/deploy sin una petición que lo autorice.
- No imprimas ni guardes en documentación `.env.local`, contraseñas, cookies, cadenas de conexión o datos de clientes. No uses pedidos/inventario de producción para pruebas. No reemplaces SQLite/Supabase ni borres tablas para arreglar un error.
- Para desarrollo: Node >=22.23.4; `npm install`, `npm run setup` solo si falta `.env.local`, `npm run api` y `npm run dev` en terminales separadas. Confirma que no estás conectando una base de producción antes de crear datos de prueba.
- Antes de entregar cambios: ejecuta `npm run check`. Para UI, revisa móvil y escritorio. Prueba compras con SQLite temporal. Actualiza `PROJECT_CONTEXT.md` cuando cambien decisiones, funciones, verificación o pendientes.

## Arranque rápido de una nueva conversación

1. Leer contexto y estado de Git; inspeccionar los archivos involucrados.
2. Entender qué está desplegado y qué solo existe localmente. No asumir que Vercel contiene el último código.
3. Continuar la petición del usuario; evitar reconstruir una funcionalidad que ya existe.
4. Comunicar en español qué cambió, cómo se verificó y qué falta publicar.
