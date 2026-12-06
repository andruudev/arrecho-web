export function fail(message, status = 400) {
  throw Object.assign(Error(message), { status });
}
export function json(res, status, data, headers = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...headers,
  });
  res.end(JSON.stringify(data));
}
export async function body(req) {
  let raw = req.body;
  if (raw === undefined) {
    let data = '';
    for await (const chunk of req) {
      data += chunk;
      if (Buffer.byteLength(data) > 100000)
        fail('Solicitud demasiado grande.', 413);
    }
    raw = data;
  }
  if (typeof raw === 'string' || Buffer.isBuffer(raw)) {
    if (Buffer.byteLength(raw) > 100000)
      fail('Solicitud demasiado grande.', 413);
    try {
      raw = JSON.parse(raw.toString());
    } catch {
      fail('JSON inválido.');
    }
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw))
    fail('Se requiere un objeto JSON.');
  if (Buffer.byteLength(JSON.stringify(raw)) > 100000)
    fail('Solicitud demasiado grande.', 413);
  return raw;
}
