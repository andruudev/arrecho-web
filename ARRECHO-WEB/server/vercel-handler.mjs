import { json } from './app.mjs';
export function createVercelHandler(initialize) {
  let initialization;
  return async function handler(req, res) {
    try {
      initialization ??= initialize();
      const app = await initialization;
      const url = new URL(req.url, 'http://localhost');
      const route =
        url.searchParams.get('route') ??
        (typeof req.query?.route === 'string' ? req.query.route : null);
      if (
        route !== null &&
        (url.pathname === '/api' || url.pathname === '/api/index')
      ) {
        url.searchParams.delete('route');
        const qs = url.searchParams.toString();
        req.url =
          '/api/' + route.replace(/^\/+|\/+$/g, '') + (qs ? `?${qs}` : '');
      }
      return await app(req, res);
    } catch (e) {
      initialization = undefined;
      console.error('API initialization failed:', e.code || e.name);
      if (!res.headersSent)
        json(res, e.status || 503, {
          error: e.status
            ? e.message
            : 'No se pudo conectar con la base de datos. Revisa DATABASE_URL y los registros de la función en Vercel.',
          code: e.code || 'API_UNAVAILABLE',
        });
    }
  };
}
