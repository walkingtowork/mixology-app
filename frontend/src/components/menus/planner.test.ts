import { describe, expect, it } from 'vitest';
import { menu, negroni } from '../../test/fixtures';
import type { Menu, MenuItem, Recipe } from '../../types/cocktails';
import { menuPalette } from './menuPalettes';
import { drinkStock, rememberTab, rememberedTab, startingTab, withAdded } from './planner';

const drink = (...stock: [string, number][]) => ({
  ...negroni,
  ingredients: stock.map(([name, stock_level], id) => ({ id, amount: 1, unit: 'oz', ingredient: { id, name, category: null, is_generic: false, stock_level } })),
}) as unknown as Recipe;

const item = (id: number, recipeId: number) => ({ id, order: id, recipe: { ...negroni, id: recipeId } }) as MenuItem;

describe('drinkStock', () => {
  it('names the one thing missing, and counts several', () => {
    expect(drinkStock(drink(['Gin', 75], ['Campari', 0]))).toEqual({ kind: 'out', label: 'Campari out' });
    expect(drinkStock(drink(['Gin', 0], ['Campari', 0]))).toEqual({ kind: 'out', label: '2 out' });
    expect(drinkStock(drink(['Gin', 25]))).toEqual({ kind: 'low', label: 'Gin low' });
  });

  it('puts what is out before what is low', () => {
    expect(drinkStock(drink(['Gin', 25], ['Campari', 0]))?.label).toBe('Campari out');
  });

  it('is ready with everything in stock, and says nothing about a recipe with no ingredients', () => {
    expect(drinkStock(drink(['Gin', 50]))?.kind).toBe('ready');
    expect(drinkStock(drink())).toBeNull();
  });
});

describe('the starting tab', () => {
  it('starts on Add, or on the drinks on a phone once there are some', () => {
    expect(startingTab(null, false, true)).toBe('add');
    expect(startingTab(null, true, true)).toBe('drinks');
    expect(startingTab(null, true, false)).toBe('add');
  });

  it('is remembered for each menu on its own', () => {
    rememberTab(3, 'share');
    expect(rememberedTab(3)).toBe('share');
    expect(rememberedTab(4)).toBeNull();
  });

  it('ignores a saved tab that no longer exists, and Drinks where there is no such tab', () => {
    localStorage.setItem('menus:3:tab', 'toString');
    expect(rememberedTab(3)).toBeNull();
    expect(startingTab('drinks', false, true)).toBe('add');
  });
});

describe('withAdded', () => {
  it("keeps a drink that an older answer doesn't have yet", () => {
    const shown = [item(1, 7), item(3, 9)];
    const older = menu({ items: [item(1, 7), item(2, 8)] });
    expect(withAdded(shown, older, 8).map(i => i.recipe.id)).toEqual([7, 9, 8]);
    expect(withAdded(shown, older, 7)).toBe(shown);
  });
});

describe('menuPalette', () => {
  const look = (top_decoration: string, bottom_decoration: string) =>
    menuPalette({ top_decoration, bottom_decoration } as Pick<Menu, 'top_decoration' | 'bottom_decoration'>);

  it('follows the top art, then the bottom art, then goes plain', () => {
    expect(look('ume', 'pumpkin')).toBe(look('ume', 'none'));
    expect(look('none', 'pumpkin')).toBe(look('maple', 'none'));
    expect(look('none', 'none')).not.toBe(look('ume', 'none'));
  });

  it('draws art it no longer knows as plain', () => {
    expect(look('dropped', 'none')).toBe(look('none', 'none'));
  });
});
