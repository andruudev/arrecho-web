import { useEffect, useState } from 'preact/hooks';
import {
  getStock,
  loadStock,
  subscribeStock,
  type StockSnapshot,
} from './stock-store';
export function useStock() {
  const [stock, setStock] = useState<StockSnapshot>({
    status: 'idle',
    rows: null,
    error: '',
  });
  useEffect(() => {
    const update = () => setStock(getStock());
    const stop = subscribeStock(update);
    update();
    void loadStock();
    return stop;
  }, []);
  return stock;
}
