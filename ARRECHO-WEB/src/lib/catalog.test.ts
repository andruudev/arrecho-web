import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  filterCatalog,
  parseFilters,
  filtersSearch,
  defaultFilters,
  type CatalogProduct,
} from './catalog';
const products: CatalogProduct[] = [
  {
    id: 'bacan',
    name: 'Bacán',
    description: 'Una tote para tu próximo plan',
    type: 'tote',
    price: 12,
    customizable: false,
    index: 0,
  },
  {
    id: 'tu-frase',
    name: 'Tu propia frase',
    description: 'Tu tote a tu manera',
    type: 'tote',
    price: 12,
    customizable: true,
    index: 1,
  },
  {
    id: 'pack',
    name: 'Trío de pines',
    description: 'Pines de tapas recuperadas',
    type: 'extra',
    price: 5,
    customizable: false,
    index: 2,
  },
];
test('catalog search ignores accents and case and combines terms', () => {
  assert.deepEqual(
    filterCatalog(
      products,
      { ...defaultFilters(), query: ' BACAN ' },
      null,
    ).map((p) => p.id),
    ['bacan'],
  );
  assert.equal(
    filterCatalog(products, { ...defaultFilters(), query: 'tote plan' }, null)
      .length,
    1,
  );
  assert.equal(
    filterCatalog(products, { ...defaultFilters(), query: '[no existe]' }, null)
      .length,
    0,
  );
});
test('type, custom designs, sort and stock filters combine consistently', () => {
  assert.deepEqual(
    filterCatalog(products, { ...defaultFilters(), type: 'custom' }, null).map(
      (p) => p.id,
    ),
    ['tu-frase'],
  );
  assert.deepEqual(
    filterCatalog(
      products,
      { ...defaultFilters(), sort: 'price-asc' },
      null,
    ).map((p) => p.id),
    ['pack', 'bacan', 'tu-frase'],
  );
  assert.deepEqual(
    filterCatalog(products, { ...defaultFilters(), available: true }, [
      { sku: 'bacan:Crudo natural', quantity: 0 },
      { sku: 'tu-frase:Crudo natural', quantity: 2 },
    ]).map((p) => p.id),
    ['tu-frase'],
  );
  assert.equal(
    filterCatalog(products, { ...defaultFilters(), available: true }, null)
      .length,
    3,
  );
});
test('shareable filters validate query values and preserve unrelated parameters', () => {
  const value = parseFilters('?q=bac%C3%A1n&tipo=custom&orden=name&stock=1');
  assert.deepEqual(
    parseFilters('?' + filtersSearch(value, '?utm_source=stand')),
    value,
  );
  assert.match(filtersSearch(value, '?utm_source=stand'), /utm_source=stand/);
  assert.equal(parseFilters('?tipo=unsafe&orden=unsafe').type, 'all');
});
