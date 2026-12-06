export async function api<T = unknown>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...options.headers },
      credentials: 'same-origin',
    });
  } catch {
    throw Error('No hay conexión con la tienda. Intenta de nuevo.');
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data)
    throw Object.assign(
      Error(
        data?.error ||
          'El servicio de pedidos no está disponible. Intenta más tarde o consulta por WhatsApp.',
      ),
      { status: response.status },
    );
  return data;
}
