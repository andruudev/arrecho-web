export function errorMessage(
  error: unknown,
  fallback = 'No se pudo completar la operación. Intenta otra vez.',
) {
  return error instanceof Error ? error.message : fallback;
}
export function errorStatus(error: unknown) {
  return error && typeof error === 'object' && 'status' in error
    ? error.status
    : undefined;
}
