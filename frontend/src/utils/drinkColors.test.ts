import theme from '../styles/theme.css?raw';
import { describe, expect, it } from 'vitest';
import { DRINK_COLORS, type DrinkColor, type Unit } from '../types/cocktails';
import { drinkColor, drinkVar, guessedColor, ingredientColor, mixedColor, tintStyle, type Colorable } from './drinkColors';

describe('drinkVar', () => {
  it.each(DRINK_COLORS)('$label is a color in the theme', ({ value }) => {
    expect(theme).toContain(`${drinkVar(value)?.slice(4, -1)}:`);
  });

  it('leaves a picture its own colors when none is chosen', () => {
    expect(drinkVar('')).toBeUndefined();
    expect(tintStyle('')).toBeUndefined();
  });
});

const named = (name: string, category?: string): Colorable => ({ name, category: category ? { name: category } : null });

describe('a bottle', () => {
  it.each<[string, DrinkColor]>([
    ['Campari', 'red'],
    ['Blue Curaçao', 'blue'],
    ['Orange Curaçao', 'orange'],
    ['Crème de mûre', 'berry'],
    ['White Creme de Cacao', 'clear'],
    ['Creme de Cacao', 'coffee'],
    ['Heavy cream', 'cream'],
    ['Dry Vermouth', 'clear'],
    ['Sweet Vermouth', 'whiskey'],
    ['Orange bitters', 'whiskey'],
    ['Chartreuse Bitters', 'green'],
    ['Chartreuse', 'green'],
    ['Hibiscus Cinnamon Gin', 'red'],
    ['Anko', 'red'],
    ['Añejo Tequila', 'honey'],
    ['Citrus vodka', 'clear'],
    ['Lime Juice', 'green'],
    ['Gin', 'clear'],
    ['Ginger Beer', 'honey'],
    // Words that only look like a color
    ['Johnnie Walker Blue Label Scotch', 'whiskey'],
    ["Rose's Lime", 'green'],
    ['Four Roses Bourbon', 'whiskey'],
  ])('called %s is %s', (name, color) => {
    expect(guessedColor(named(name))).toBe(color);
  });

  it('goes by its category when its name says nothing', () => {
    expect(guessedColor(named('Montenegro', 'Amari & Aperitivi'))).toBe('coffee');
    expect(guessedColor(named('Lagavulin 16', 'Scotch'))).toBe('whiskey');
    expect(guessedColor(named('Hibiki', 'Japanese Whiskies'))).toBe('whiskey');
    expect(guessedColor(named('Campari', 'Bitters'))).toBe('red');   // its name comes first
    expect(guessedColor(named('Something else', 'Pantry'))).toBe('clear');
    expect(guessedColor(named('Something else'))).toBe('clear');
  });

  it('is the color chosen for it, whatever its name', () => {
    expect(ingredientColor({ ...named('Gin'), color: 'berry' })).toBe('berry');
    expect(ingredientColor({ ...named('Campari'), color: '' })).toBe('red');
  });
});

type Line = [amount: number, unit: Unit, name: string, color?: DrinkColor];
const lines = (...all: Line[]) => all.map(([amount, unit, name, color = '' as const]) =>
  ({ amount, unit, ingredient: { ...named(name), color } }));

describe('a drink', () => {
  it.each<[string, DrinkColor, Line[]]>([
    ['Negroni', 'red', [[1, 'oz', 'Gin'], [1, 'oz', 'Campari'], [1, 'oz', 'Sweet Vermouth']]],
    ['Martini', 'clear', [[2.5, 'oz', 'Gin'], [0.5, 'oz', 'Dry Vermouth'], [1, 'dash', 'Orange bitters']]],
    ['Old Fashioned', 'whiskey', [[2, 'oz', 'Bourbon'], [0.25, 'oz', 'Simple syrup'], [2, 'dash', 'Angostura bitters']]],
    ['Margarita', 'green', [[2, 'oz', 'Tequila'], [1, 'oz', 'Orange liqueur'], [1, 'oz', 'Lime Juice']]],
    ['Espresso Martini', 'coffee', [[2, 'oz', 'Vodka'], [1, 'oz', 'Espresso'], [0.5, 'oz', 'Coffee liqueur']]],
    ['White Russian', 'cream', [[2, 'oz', 'Vodka'], [1, 'oz', 'Kahlua'], [1, 'oz', 'Heavy cream']]],
    ['Bramble', 'berry', [[2, 'oz', 'Gin'], [1, 'oz', 'Lemon Juice'], [0.5, 'oz', 'Crème de mûre']]],
    // The two the first version of the rule got wrong
    ['Grasshopper', 'green', [[1, 'oz', 'Creme de Menthe'], [2, 'oz', 'Heavy cream'], [1, 'oz', 'White Creme de Cacao']]],
    ['21st Century', 'lemon', [[2, 'oz', 'Tequila'], [0.75, 'oz', 'Creme de Cacao'], [0.75, 'oz', 'Lemon Juice'], [1, 'spritz', 'Absinthe']]],
  ])('like a %s is %s', (_, color, recipe) => {
    expect(mixedColor(lines(...recipe))).toBe(color);
  });

  it('measures millilitres and ounces alike', () => {
    expect(mixedColor(lines([60, 'ml', 'Bourbon'], [1, 'oz', 'Lemon Juice']))).toBe('whiskey');
  });

  it('takes the color chosen for an ingredient, strongly enough to show', () => {
    const sour: Line[] = [[2, 'oz', 'Gin'], [0.75, 'oz', 'Lemon Juice']];
    expect(mixedColor(lines(...sour))).toBe('lemon');
    expect(mixedColor(lines([2, 'oz', 'Gin', 'blue'], sour[1]))).toBe('blue');
  });

  it('is the color chosen on its recipe above all', () => {
    const ingredients = lines([1, 'oz', 'Campari']);
    expect(drinkColor({ color: 'blue', ingredients })).toBe('blue');
    expect(drinkColor({ color: '', ingredients })).toBe('red');
  });

  it('has none with no ingredients', () => {
    expect(drinkColor({ color: '', ingredients: [] })).toBe('');
  });
});
