import { describe, expect, it } from 'vitest';
import type { Ingredient, StockLevel } from '../../types/cocktails';
import {
  applyFilters, counts, countByCategory, groupByShelf, isFiltered, readFilters, VIEWS, writeFilters, type IngredientFilters,
} from './ingredients';

const bitters = { id: 1, name: 'Bitters', notes: null };
const liqueurs = { id: 2, name: 'Fruit Liqueurs', notes: null };

function ing(id: number, name: string, stock: StockLevel, category: typeof bitters | null, used = 0): Ingredient {
  return { id, name, category, is_generic: false, color: '', stock_level: stock, recipe_count: used };
}

const BAR = [
  ing(1, 'Angostura Bitters', 75, bitters, 10),
  ing(2, 'Cointreau', 25, liqueurs, 4),
  ing(3, 'Absinthe', 0, null, 1),
  ing(4, 'Crème de mûre', 100, liqueurs, 0),
];

const plain = readFilters(new URLSearchParams());
const names = (list: Ingredient[]) => list.map(i => i.name);
const nothingToBuy = () => false;

describe('the ingredient page rules', () => {
  it('reads and writes the view, filters and sort in the address, leaving defaults out', () => {
    expect(writeFilters(plain).toString()).toBe('');
    const f: IngredientFilters = { q: 'gin', view: 'table', category: 'none', low: true, buy: true, sort: 'stock', desc: true };
    const query = writeFilters(f).toString();
    expect(query).toBe('view=table&q=gin&cat=none&low=1&buy=1&sort=-stock');
    expect(readFilters(new URLSearchParams(query))).toEqual(f);
  });

  it('reads each view back from the address', () => {
    for (const { value } of VIEWS) {
      expect(readFilters(writeFilters({ ...plain, view: value })).view).toBe(value);
    }
  });

  it('ignores nonsense in the address', () => {
    expect(readFilters(new URLSearchParams('view=shelf&cat=-4&sort=-colour'))).toEqual(plain);
  });

  it('searches names and category names, without accents, every word', () => {
    expect(names(applyFilters(BAR, { ...plain, q: 'liqueur' }, nothingToBuy))).toEqual(['Cointreau', 'Crème de mûre']);
    expect(names(applyFilters(BAR, { ...plain, q: 'creme mure' }, nothingToBuy))).toEqual(['Crème de mûre']);
  });

  it('filters by a category, by having none, by running low and by the buy list', () => {
    expect(names(applyFilters(BAR, { ...plain, category: 2 }, nothingToBuy))).toEqual(['Cointreau', 'Crème de mûre']);
    expect(names(applyFilters(BAR, { ...plain, category: 'none' }, nothingToBuy))).toEqual(['Absinthe']);
    expect(names(applyFilters(BAR, { ...plain, low: true }, nothingToBuy))).toEqual(['Absinthe', 'Cointreau']);
    expect(names(applyFilters(BAR, { ...plain, buy: true }, id => id === 4))).toEqual(['Crème de mûre']);
    expect(isFiltered({ ...plain, view: 'table', sort: 'used' })).toBe(false);
  });

  it('sorts the table by category (none last), stock and use, either way', () => {
    const by = (key: IngredientFilters['sort'], desc = false) => names(applyFilters(BAR, plain, nothingToBuy, { key, desc }));
    expect(by('name')).toEqual(['Absinthe', 'Angostura Bitters', 'Cointreau', 'Crème de mûre']);
    expect(by('category')).toEqual(['Angostura Bitters', 'Cointreau', 'Crème de mûre', 'Absinthe']);
    expect(by('stock')).toEqual(['Absinthe', 'Cointreau', 'Angostura Bitters', 'Crème de mûre']);
    expect(by('used', true)).toEqual(['Angostura Bitters', 'Cointreau', 'Absinthe', 'Crème de mûre']);
  });

  it('counts the quick filters across the whole bar, and each category', () => {
    expect(counts(BAR, id => id === 1)).toEqual({ low: 2, buy: 1, uncategorized: 1 });
    expect(countByCategory(BAR)).toEqual(new Map([[1, 1], [2, 2]]));
  });

  it('puts ingredients on shelves: the loose ones first, then by name, empty ones if asked', () => {
    const amari = { id: 3, name: 'Amari', notes: null };
    const shelves = (withEmpty: boolean, bar = BAR) =>
      groupByShelf(bar, [liqueurs, bitters, amari], withEmpty).map(s => [s.category?.name ?? null, names(s.items)]);
    expect(shelves(true)).toEqual([
      [null, ['Absinthe']],
      ['Amari', []],
      ['Bitters', ['Angostura Bitters']],
      ['Fruit Liqueurs', ['Cointreau', 'Crème de mûre']],
    ]);
    expect(shelves(false).map(([name]) => name)).toEqual([null, 'Bitters', 'Fruit Liqueurs']);
    expect(shelves(false, [BAR[0]]).map(([name]) => name)).toEqual(['Bitters']);
  });
});
