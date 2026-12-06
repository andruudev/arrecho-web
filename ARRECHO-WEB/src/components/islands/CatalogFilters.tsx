import { useEffect, useRef, useState } from 'preact/hooks';
import {
  defaultFilters,
  parseFilters,
  filtersSearch,
  filterCatalog,
  type CatalogFilters as Filters,
  type CatalogProduct,
} from '../../lib/catalog';
import { useStock } from '../../lib/use-stock';
import { loadStock } from '../../lib/stock-store';
export default function CatalogFilters() {
  const [filters, setFilters] = useState<Filters>(defaultFilters),
    [ready, setReady] = useState(false),
    [count, setCount] = useState<number | null>(null);
  const cards = useRef<{ node: HTMLElement; product: CatalogProduct }[]>([]);
  const stock = useStock();
  useEffect(() => {
    cards.current = Array.from(
      document.querySelectorAll<HTMLElement>('[data-catalog-card]'),
    ).map((node, index) => ({
      node,
      product: {
        id: node.dataset.id!,
        name: node.dataset.name!,
        description: node.dataset.description || '',
        type: node.dataset.type as CatalogProduct['type'],
        price: Number(node.dataset.price),
        customizable: node.dataset.custom === 'true',
        index,
      },
    }));
    const pop = () => setFilters(parseFilters(location.search));
    pop();
    setReady(true);
    window.addEventListener('popstate', pop);
    return () => window.removeEventListener('popstate', pop);
  }, []);
  useEffect(() => {
    if (!ready) return;
    const results = filterCatalog(
      cards.current.map((c) => c.product),
      filters,
      stock.rows,
    );
    const ids = new Set(results.map((p) => p.id)),
      order = new Map(results.map((p, i) => [p.id, i]));
    for (const { node, product } of cards.current)
      node.hidden = !ids.has(product.id);
    for (const group of document.querySelectorAll<HTMLElement>(
      '[data-catalog-group]',
    )) {
      const grid = group.querySelector<HTMLElement>('.product-grid');
      if (grid) {
        const sorted = cards.current
          .filter((c) => c.node.parentElement === grid)
          .sort(
            (a, b) =>
              (order.get(a.product.id) ?? 10000 + a.product.index) -
              (order.get(b.product.id) ?? 10000 + b.product.index),
          );
        sorted.forEach(({ node }, index) => {
          if (grid.children[index] !== node)
            grid.insertBefore(node, grid.children[index] || null);
        });
      }
      group.hidden = !group.querySelector('[data-catalog-card]:not([hidden])');
    }
    setCount(results.length);
    const search = filtersSearch(filters, location.search),
      url = location.pathname + (search ? '?' + search : '') + location.hash;
    if (url !== location.pathname + location.search + location.hash)
      history.replaceState(null, '', url);
  }, [filters, stock.rows, ready]);
  const active =
    filters.query ||
    filters.type !== 'all' ||
    filters.sort !== 'featured' ||
    filters.available;
  return (
    <div class="catalog-tools">
      <div class="catalog-search">
        <label class="field">
          ¿Cuál va contigo?
          <input
            type="search"
            placeholder="Prueba «bacán», «tapa» o «tu frase»"
            maxLength={100}
            value={filters.query}
            onInput={(e) =>
              setFilters({ ...filters, query: e.currentTarget.value })
            }
            disabled={!ready}
          />
        </label>
        <label class="field">
          Orden en cada categoría
          <select
            aria-label="Orden en cada categoría"
            value={filters.sort}
            onChange={(e) =>
              setFilters({
                ...filters,
                sort: e.currentTarget.value as Filters['sort'],
              })
            }
            disabled={!ready}
          >
            <option value="featured">Nuestra selección</option>
            <option value="price-asc">Menor precio</option>
            <option value="price-desc">Mayor precio</option>
            <option value="name">Nombre: A a Z</option>
          </select>
        </label>
      </div>
      <div class="catalog-filter-row">
        <div class="choices" role="group" aria-label="Tipo de producto">
          {(
            [
              ['all', 'Todo'],
              ['tote', 'Totes'],
              ['extra', 'Pines y extras'],
              ['custom', 'Con tu frase'],
            ] as const
          ).map(([value, label]) => (
            <button
              class={`choice ${filters.type === value ? 'active' : ''}`}
              aria-pressed={filters.type === value}
              onClick={() => setFilters({ ...filters, type: value })}
              disabled={!ready}
            >
              {label}
            </button>
          ))}
        </div>
        <label class="available-filter">
          <input
            type="checkbox"
            checked={filters.available}
            disabled={!ready || stock.rows === null}
            onChange={(e) =>
              setFilters({ ...filters, available: e.currentTarget.checked })
            }
          />{' '}
          Solo disponibles
        </label>
      </div>
      <div class="catalog-results">
        <p role="status" aria-live="polite">
          {count === null
            ? 'Explora toda la colección.'
            : `${count} ${count === 1 ? 'producto para tu próximo plan' : 'productos para tu próximo plan'}.`}
        </p>
        {active && (
          <button
            class="stock-retry"
            onClick={() => setFilters(defaultFilters())}
          >
            Limpiar filtros
          </button>
        )}
      </div>
      {stock.status === 'error' && (
        <p class="checkout-hint">
          No pudimos consultar las existencias. Mostramos los diseños para que
          puedas explorarlos.{' '}
          <button class="stock-retry" onClick={() => void loadStock(true)}>
            Reintentar stock
          </button>
        </p>
      )}
      {count === 0 && (
        <div class="catalog-empty">
          <h2>Esa mezcla todavía no aparece.</h2>
          <p>
            Prueba con otra palabra o quita algún filtro. También puedes
            inventarte tu propia frase.
          </p>
          <div class="choices">
            <button class="choice" onClick={() => setFilters(defaultFilters())}>
              Ver toda la colección
            </button>
            <a class="button" href="/armar-tote?tote=tu-frase">
              Escribir mi frase ↗
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
