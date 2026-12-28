import { describe, expect, it } from 'vitest';
import type { LibraryRecipe } from '../../types/cocktails';
import {
  applyFilters, canMakeNow, formatAmount, matchesSearch, readFilters, usedCategories, writeFilters,
} from './library';
import { groupByLetter, letterOf } from '../../utils/letters';

function recipe(id: number, name: string, ingredients: [string, number][] = [], extra: Partial<LibraryRecipe> = {}): LibraryRecipe {
  return {
    id, name, description: null, notes: null, garnish: null, glass: null, source_url: null, menus: [],
    ingredients: ingredients.map(([ingName, stock], i) => ({
      id: id * 10 + i, amount: 1, unit: 'oz',
      ingredient: { id: id * 10 + i, name: ingName, category: null, is_generic: false, stock_level: stock },
    })),
    ...extra,
  } as LibraryRecipe;
}

describe('the recipe library rules', () => {
  it('formats amounts as a bartender would write them', () => {
    expect(formatAmount(2)).toBe('2');
    expect(formatAmount('1.00')).toBe('1');
    expect(formatAmount(0.75)).toBe('¾');
    expect(formatAmount(0.33)).toBe('⅓');
    expect(formatAmount(1.5)).toBe('1½');
    expect(formatAmount(0.67)).toBe('⅔');
    expect(formatAmount(0.4)).toBe('0.4');
    expect([0.125, 0.375, 0.625, 0.875].map(formatAmount)).toEqual(['⅛', '⅜', '⅝', '⅞']);
  });

  it('searches names, ingredients and garnish, ignoring case and accents, with every word', () => {
    const r = recipe(1, 'Brandy Alexander', [['Crème de cacao', 75], ['Cognac', 75]], { garnish: 'Grated nutmeg' });
    expect(matchesSearch(r, 'creme')).toBe(true);
    expect(matchesSearch(r, 'NUTMEG')).toBe(true);
    expect(matchesSearch(r, 'alexander cognac')).toBe(true);
    expect(matchesSearch(r, 'alexander gin')).toBe(false);
    expect(matchesSearch(r, '  ')).toBe(true);
  });

  it('can make a recipe only when every ingredient is in stock', () => {
    expect(canMakeNow(recipe(1, 'A', [['Gin', 75], ['Lime', 25]]))).toBe(true);
    expect(canMakeNow(recipe(2, 'B', [['Gin', 75], ['Lime', 0]]))).toBe(false);
    expect(canMakeNow(recipe(3, 'C'))).toBe(false);
  });

  it('files recipes under their first letter, with digits and symbols under #', () => {
    expect(letterOf('Éclair')).toBe('E');
    expect(letterOf('21st Century')).toBe('#');
    const groups = groupByLetter(applyFilters(
      [recipe(1, 'Bramble'), recipe(2, 'Aviation'), recipe(3, 'americano'), recipe(4, '21st Century')],
      readFilters(new URLSearchParams()),
    ));
    expect(groups.map(g => [g.letter, g.items.map(r => r.name)])).toEqual([
      ['#', ['21st Century']],
      ['A', ['americano', 'Aviation']],
      ['B', ['Bramble']],
    ]);
  });

  it('sorts newest first by when the recipe was added', () => {
    const shown = applyFilters([recipe(1, 'A'), recipe(3, 'C'), recipe(2, 'B')], { ...readFilters(new URLSearchParams()), sort: 'newest' });
    expect(shown.map(r => r.id)).toEqual([3, 2, 1]);
  });

  it('offers each category the recipes use, by name, counting each recipe once', () => {
    const withCategory = (r: LibraryRecipe, id: number, name: string) => ({
      ...r, ingredients: r.ingredients.map(ri => ({ ...ri, ingredient: { ...ri.ingredient, category: { id, name } } })),
    }) as LibraryRecipe;
    const recipes = [
      withCategory(recipe(1, 'A', [['Gin', 75]]), 5, 'Gin'),
      withCategory(recipe(2, 'B', [['Rum', 75], ['Dark rum', 75]]), 3, 'Rum'),
      withCategory(recipe(3, 'C', [['Gin', 75]]), 5, 'Gin'),
      recipe(4, 'D', [['Lime', 75]]),   // no category
    ];
    expect(usedCategories(recipes)).toEqual([{ id: 5, name: 'Gin', count: 2 }, { id: 3, name: 'Rum', count: 1 }]);
  });

  it('keeps filters in the address, leaving the defaults out', () => {
    const filters = readFilters(new URLSearchParams('q=gin&cat=3&can=1&menu=1&sort=newest'));
    expect(filters).toEqual({ q: 'gin', category: 3, canMake: true, onMenu: true, sort: 'newest' });
    expect(writeFilters(filters).toString()).toBe('q=gin&cat=3&can=1&menu=1&sort=newest');
    expect(writeFilters(readFilters(new URLSearchParams('cat=abc&sort=sideways'))).toString()).toBe('');
  });
});
