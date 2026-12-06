import { api } from './api';
import { parseStock, type StockRow } from './inventory';
export type StockSnapshot = {
  status: 'idle' | 'loading' | 'ready' | 'error';
  rows: StockRow[] | null;
  error: string;
};
let snapshot: StockSnapshot = { status: 'idle', rows: null, error: '' };
let updated = 0,
  inflight: Promise<StockSnapshot> | null = null;
const listeners = new Set<() => void>();
export const getStock = () => snapshot;
const emit = () => listeners.forEach((fn) => fn());
export function loadStock(force = false): Promise<StockSnapshot> {
  if (inflight) return inflight;
  if (!force && snapshot.status === 'ready' && Date.now() - updated < 15000)
    return Promise.resolve(snapshot);
  snapshot = { ...snapshot, status: 'loading', error: '' };
  emit();
  inflight = (async () => {
    try {
      const rows = parseStock(
        await api('/stock', { signal: AbortSignal.timeout(12000) }),
      );
      updated = Date.now();
      snapshot = { status: 'ready', rows, error: '' };
    } catch {
      snapshot = {
        status: 'error',
        rows: null,
        error: 'No pudimos comprobar el stock. Puedes consultar por WhatsApp.',
      };
    } finally {
      inflight = null;
      emit();
    }
    return snapshot;
  })();
  return inflight;
}
function onFocus() {
  if (document.visibilityState === 'visible') void loadStock(true);
}
export function subscribeStock(fn: () => void) {
  if (!listeners.size) {
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
  }
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
    if (!listeners.size) {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    }
  };
}
