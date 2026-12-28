import { describe, expect, it } from 'vitest';
import type { Ingredient } from '../../types/cocktails';
import { exactIngredient, matchIngredients, optionName, readLine, resolveLine } from './lineReader';

const ing = (id: number, name: string) => ({ id, name, category: null, is_generic: false, stock_level: 75 }) as Ingredient;
const BAR = [
  ing(1, 'Lime juice'), ing(2, 'Lemon juice'), ing(3, 'Chai syrup'), ing(4, 'Chai-infused bourbon'),
  ing(5, 'Bourbon'), ing(6, 'Angostura bitters'), ing(7, 'Rye'), ing(8, 'Crème de cacao'), ing(9, 'Simple syrup'),
];

describe('reading an ingredient line', () => {
  it.each([
    ['2 oz bourbon', 2, 'oz', 'bourbon'],
    ['¾ oz lime juice', 0.75, 'oz', 'lime juice'],
    ['3/4 oz lime juice', 0.75, 'oz', 'lime juice'],
    ['1 1/2 oz rye', 1.5, 'oz', 'rye'],
    ['1½ oz rye', 1.5, 'oz', 'rye'],
    ['1 ½ oz rye', 1.5, 'oz', 'rye'],
    ['1.5oz rye', 1.5, 'oz', 'rye'],
    ['0,5 oz rye', 0.5, 'oz', 'rye'],
    ['0.5 oz lemon juice', 0.5, 'oz', 'lemon juice'],
    ['.5oz lemon juice', 0.5, 'oz', 'lemon juice'],
    ['.5 oz lemon juice', 0.5, 'oz', 'lemon juice'],
    ['.5-.75 oz lemon juice', 0.5, 'oz', 'lemon juice'],
    ['2 dashes Angostura bitters', 2, 'dash', 'Angostura bitters'],
    ['1-2 dashes Angostura', 1, 'dash', 'Angostura'],
    ['1 barspoon of maraschino', 1, 'barspoon', 'maraschino'],
    ['1 bar spoon maraschino', 1, 'barspoon', 'maraschino'],
    ['3 cl gin', 30, 'ml', 'gin'],
    ['22.5 ml lemon', 22.5, 'ml', 'lemon'],
    ['2 fl oz cream', 2, 'oz', 'cream'],
    ['rinse absinthe', 1, 'rinse', 'absinthe'],
    ['pinch of salt', 1, 'pinch', 'salt'],
    ['- 1 oz lime juice (about 22 ml)', 1, 'oz', 'lime juice'],
    ['2. ½ oz simple syrup', 0.5, 'oz', 'simple syrup'],
    ['3 drops saline', 3, 'drops', 'saline'],
    ['1 tsp sugar', 1, 'tsp', 'sugar'],
  ])('reads "%s"', (line, amount, unit, rest) => {
    expect(readLine(line)).toEqual({ amount, unit, rest });
  });

  it('leaves the unit empty when there is none, and the amount when there is none', () => {
    expect(readLine('2 mint leaves')).toEqual({ amount: 2, unit: null, rest: 'mint leaves' });
    expect(readLine('bourbon')).toEqual({ amount: null, unit: null, rest: 'bourbon' });
  });

  it("doesn't take the start of a word for a unit", () => {
    expect(readLine('1 ozark whiskey')).toEqual({ amount: 1, unit: null, rest: 'ozark whiskey' });
    expect(readLine('1 oz mlk')).toEqual({ amount: 1, unit: 'oz', rest: 'mlk' });
  });
});

describe('matching what was written to the bar', () => {
  const names = (written: string, exclude?: Set<number>) => matchIngredients(written, BAR, exclude).map(i => i.name);

  it('puts an exact name first, ignoring case, accents and words like "fresh"', () => {
    expect(names('lime juice')[0]).toBe('Lime juice');
    expect(names('fresh lime juice')[0]).toBe('Lime juice');
    expect(names('creme de cacao')[0]).toBe('Crème de cacao');
  });

  it('finds an ingredient from the start of its name, shortest first', () => {
    expect(names('chai')).toEqual(['Chai syrup', 'Chai-infused bourbon']);
  });

  it('finds one when the line says more than its name', () => {
    expect(names('angostura')).toEqual(['Angostura bitters']);
    expect(names('lime juice, strained')[0]).toBe('Lime juice');
  });

  it('leaves out ingredients already on another line', () => {
    expect(names('chai', new Set([3]))).toEqual(['Chai-infused bourbon']);
  });

  it('matches nothing for a name the bar does not have', () => {
    expect(names('yuzu')).toEqual([]);
  });

  it('knows an exact name when it sees one', () => {
    expect(exactIngredient('BOURBON ', BAR)?.id).toBe(5);
    expect(exactIngredient('bourb', BAR)).toBeNull();
  });
});

describe('resolving a line in the editor', () => {
  const resolve = (text: string, extra: { pinnedId?: number; choice?: number; used?: number[] } = {}) =>
    resolveLine({ text, pinnedId: extra.pinnedId ?? null, choice: extra.choice ?? 0 }, BAR, new Set(extra.used ?? []));

  it('names the best match, and the arrow keys move through the rest and a new ingredient', () => {
    expect(optionName(resolve('¼ oz chai').chosen!)).toBe('Chai syrup');
    expect(optionName(resolve('¼ oz chai', { choice: 1 }).chosen!)).toBe('Chai-infused bourbon');
    expect(resolve('¼ oz chai', { choice: 2 }).chosen).toEqual({ kind: 'new', name: 'Chai' });
    expect(optionName(resolve('¼ oz chai', { choice: 3 }).chosen!)).toBe('Chai syrup');   // wraps round
    expect(optionName(resolve('¼ oz chai', { choice: -1 }).chosen!)).toBe('Chai');
  });

  it("doesn't offer a new ingredient by a name the bar already has", () => {
    expect(resolve('2 oz bourbon').options.map(optionName)).toEqual(['Bourbon', 'Chai-infused bourbon']);
  });

  it('offers a new ingredient when nothing matches', () => {
    expect(resolve('1 oz yuzu juice').chosen).toEqual({ kind: 'new', name: 'Yuzu juice' });   // capitalised like the bar
    expect(resolve('1 oz yuzu juice').error).toBeNull();
  });

  it('keeps a committed line on its ingredient while the name is unchanged', () => {
    expect(optionName(resolve('1 oz chai-infused bourbon', { pinnedId: 4 }).chosen!)).toBe('Chai-infused bourbon');
    expect(optionName(resolve('2 oz Chai-infused bourbon', { pinnedId: 4 }).chosen!)).toBe('Chai-infused bourbon');
    expect(optionName(resolve('1 oz chai', { pinnedId: 4 }).chosen!)).toBe('Chai syrup');
  });

  it.each([
    ['1 oz', 'Name the ingredient after the amount.'],
    ['bourbon', 'Start with an amount and unit, like "1 oz".'],
    ['2 bourbon', 'Add a unit after the amount: oz, ml, dash, barspoon…'],
    ['0 oz bourbon', 'The amount has to be more than 0.'],
  ])('says what\'s missing from "%s"', (text, error) => {
    expect(resolve(text).error).toBe(error);
  });

  it('refuses an ingredient already on another line', () => {
    expect(resolve('1 oz bourbon', { used: [5] }).error).toBe('Bourbon is already in this recipe.');
  });

  it('has nothing to say about a blank line', () => {
    expect(resolve('  ')).toMatchObject({ error: null, chosen: null });
  });
});
