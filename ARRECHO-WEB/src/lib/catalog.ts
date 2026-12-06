import { productAvailability, type StockRow } from './inventory';
export type CatalogProduct = {
  id: string;
  name: string;
  description: string;
  type: 'tote' | 'extra';
  price: number;
  customizable: boolean;
  index: number;
};
export type CatalogFilters = {
  query: string;
  type: 'all' | 'tote' | 'extra' | 'custom';
  sort: 'featured' | 'price-asc' | 'price-desc' | 'name';
  available: boolean;
};
export const defaultFilters = (): CatalogFilters => ({
  query: '',
  type: 'all',
  sort: 'featured',
  available: false,
});
const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es')
    .trim();
export function parseFilters(search: string): CatalogFilters {
  const params = new URLSearchParams(search),
    type = params.get('tipo'),
    sort = params.get('orden');
  return {
    query: (params.get('q') || '').slice(0, 100),
    type: ['tote', 'extra', 'custom'].includes(type || '')
      ? (type as CatalogFilters['type'])
      : 'all',
    sort: ['price-asc', 'price-desc', 'name'].includes(sort || '')
      ? (sort as CatalogFilters['sort'])
      : 'featured',
    available: params.get('stock') === '1',
  };
}
export function filterCatalog(
  products: CatalogProduct[],
  filters: CatalogFilters,
  rows: StockRow[] | null,
) {
  const terms = normalize(filters.query).split(/\s+/).filter(Boolean);
  const results = products.filter(
    (p) =>
      (filters.type === 'all' ||
        (filters.type === 'custom' && p.customizable) ||
        p.type === filters.type) &&
      terms.every((term) =>
        normalize(`${p.name} ${p.description}`).includes(term),
      ) &&
      (!filters.available ||
        rows === null ||
        (productAvailability(rows, p.id, p.type === 'tote') || 0) > 0),
  );
  return results.sort((a, b) =>
    filters.sort === 'price-asc'
      ? a.price - b.price || a.index - b.index
      : filters.sort === 'price-desc'
        ? b.price - a.price || a.index - b.index
        : filters.sort === 'name'
          ? a.name.localeCompare(b.name, 'es') || a.index - b.index
          : a.index - b.index,
  );
}
export function filtersSearch(filters: CatalogFilters, current: string) {
  const params = new URLSearchParams(current);
  for (const key of ['q', 'tipo', 'orden', 'stock']) params.delete(key);
  if (filters.query.trim()) params.set('q', filters.query.trim());
  if (filters.type !== 'all') params.set('tipo', filters.type);
  if (filters.sort !== 'featured') params.set('orden', filters.sort);
  if (filters.available) params.set('stock', '1');
  return params.toString();
}
