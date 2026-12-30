import { describe, expect, it } from 'vitest';
import type { Ingredient } from '../../types/cocktails';
import { bottleNote, exactIngredient, matchIngredients, newLine, noteLine, optionName, prepNote, readLine, resolveLine, resolveLines, writeLine } from './lineReader';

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
    expect(readLine('2 bourbon')).toEqual({ amount: 2, unit: null, rest: 'bourbon' });
    expect(readLine('bourbon')).toEqual({ amount: null, unit: null, rest: 'bourbon' });
  });

  it.each([
    ['Half a lemon (quartered)', 0.5, 'whole', 'lemon'],
    ['Half an ounce of lime juice', 0.5, 'oz', 'lime juice'],
    ['One and a half oz gin', 1.5, 'oz', 'gin'],
    ['Two dashes of bitters', 2, 'dash', 'bitters'],
    ['A dash of bitters', 1, 'dash', 'bitters'],
    ['one egg white', 1, 'whole', 'egg white'],
    ['Half Moon', null, null, 'Half Moon'],
    ['One of a Kind', null, null, 'One of a Kind'],
    ['A La Mode', null, null, 'A La Mode'],
  ])('reads an amount in words: "%s"', (line, amount, unit, rest) => {
    expect(readLine(line)).toEqual({ amount, unit, rest });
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
    ['2 bourbon', 'Add a unit after the amount: oz, ml, dash… or “whole” for something you count.'],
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

describe('things a recipe counts', () => {
  it.each([
    ['1 egg', 1, 'egg'],
    ['1 whole egg', 1, 'egg'],
    ['1 raw egg white OR 3/4 oz. aquafaba *', 1, 'egg white'],
    ['3 strawberries', 3, 'strawberry'],
    ['8 mint leaves', 8, 'mint leaf'],
    ['2 sugar cubes', 2, 'sugar cube'],
    ['1 slice of cucumber', 1, 'slice of cucumber'],
    ['1 whole star fruit', 1, 'star fruit'],   // not one we know, but it says so
  ])('reads "%s" without a unit', (line, amount, rest) => {
    expect(readLine(line)).toEqual({ amount, unit: 'whole', rest });
  });

  it.each(['2 lime juice', '1 strawberry syrup', '1 orange liqueur', '2 cherry heering', '12/ oz egg white'])('still asks for a unit in "%s"', line => {
    expect(readLine(line).unit).toBeNull();
  });

  it.each(['Egg', 'Strawberry', 'Mint leaf', 'Star fruit', 'Raw egg'])('writes "%s" back so it reads the same', name => {
    const line = writeLine(2, 'whole', name, String);
    expect(readLine(line)).toMatchObject({ amount: 2, unit: 'whole' });
    expect(writeLine(2, 'whole', 'Egg', String)).toBe('2 Egg');
  });

  it('reads the first of a range with its unit written twice', () => {
    expect(readLine('1/2oz - 3/4oz (15ml - 22ml) Lime Juice')).toEqual({ amount: 0.5, unit: 'oz', rest: 'Lime Juice' });
  });
});

describe('two lines of one recipe that match the same ingredient', () => {
  const scotch = { id: 1, name: 'Scotch', category: null, stock_level: 100 } as Ingredient;
  const names = (texts: string[], bar = [scotch]) =>
    resolveLines(texts.map(t => newLine(t)), bar).map(r => r.chosen && `${r.chosen.kind}: ${optionName(r.chosen)}`);

  it('gives it to the first, and takes the second as something else', () => {
    expect(names(['2 oz blended scotch', '1/4 oz Islay scotch'])).toEqual(['ingredient: Scotch', 'new: Islay scotch']);
  });

  it('gives it to the line that names it outright, wherever that is', () => {
    expect(names(['2 oz blended scotch', '1/4 oz scotch'])).toEqual(['new: Blended scotch', 'ingredient: Scotch']);
  });
});

describe('a word that makes it a different ingredient', () => {
  const bar = ['Gin', 'Honey syrup', 'Egg white', 'Rum', 'Lemon', 'Mint leaves', 'Honey ginger liqueur', 'Lime juice'].map((name, i) => ({ id: i + 1, name, category: null, stock_level: 100 }) as Ingredient);
  const options = (text: string) => resolveLines([newLine(text)], bar)[0].options.map(optionName);

  it.each([
    ['1 oz Plymouth sloe gin', ['Plymouth sloe gin', 'Gin']],
    ['1 oz honey ginger syrup', ['Honey ginger syrup', 'Honey syrup']],
    ['1 egg', ['Egg', 'Egg white']],
    ['4 lemon slices', ['Lemon slice', 'Lemon']],
    ['8 mint leaves', ['Mint leaves', 'Mint leaf']],   // the bar's own name for it
    ['1/2 whole lime', ['Lime', 'Lime juice']],
    ['1 oz lime', ['Lime juice', 'Lime']],   // measured, so the juice
    ['1 oz honey gi', ['Honey ginger liqueur', 'Honey gi']],   // still being typed
    ['1 oz white rum', ['Rum', 'White rum']],   // still rum
  ])('reads "%s" with the likelier choice first, the other still offered', (text, names) => {
    expect(options(text)).toEqual(names);
  });
});

describe('how to prepare an ingredient', () => {
  it.each<[string, number, string, string]>([
    ['4 lemon slices cut in 1/2 (remove seeds)', 4, 'lemon slice', 'Lemon slices: cut in 1/2, remove seeds'],
    ['1/2 whole lemon, sliced into 8ths', 0.5, 'lemon', 'Lemon: sliced into 8ths'],
    ['1/2 lemon sliced into 8ths', 0.5, 'lemon', 'Lemon: sliced into 8ths'],
    ['1 small ripe peach (cut into pieces)', 1, 'peach', 'Peach: cut into pieces'],
    ['3 strawberries, thinly sliced', 3, 'strawberry', 'Strawberries: thinly sliced'],
    ['1/2 oz. (15 ml) rich Demerara syrup (2:1 sugar:water)', 0.5, 'rich Demerara syrup', 'Rich Demerara syrup: 2:1 sugar:water'],
    ['1 oz lime juice (about 30 ml)', 1, 'lime juice', ''],
    ['4 oz black tea (120-150 ml)', 4, 'black tea', ''],
    ['1 oz fresh sliced ginger', 1, 'fresh sliced ginger', ''],
    ['2 pitted cherries', 2, 'pitted cherry', ''],
  ])('comes off "%s" for the notes', (line, amount, rest, note) => {
    expect(readLine(line)).toMatchObject({ amount, rest });
    expect(prepNote(line)).toBe(note);
  });
});

describe('the bottle a recipe asked for', () => {
  const at = (text: string) => { const line = newLine(text); return { line, resolved: resolveLines([line], BAR)[0] }; };
  const note = (text: string) => { const { resolved } = at(text); return bottleNote(resolved.chosen, resolved.written); };

  it.each([
    ['2 oz Elijah Craig bourbon', 'Bourbon: Elijah Craig bourbon'],
    ['2 oz fresh lime juice', ''],
    ['2 dashes Angostura', ''],   // the bar's name says more
    ['1 oz rich simple syrup', ''],
    ['2 oz bourbon whiskey', ''],
    ['2 oz Campari', ''],         // new, so it keeps its own name
  ])('"%s" notes "%s"', (text, expected) => {
    expect(note(text)).toBe(expected);
  });

  it('is not put back once deleted from the notes, unless the line changes', () => {
    const { line, resolved } = at('2 oz Elijah Craig bourbon');
    const first = noteLine('Stir.', line, resolved);
    expect(first.notes).toBe('Stir.\nBourbon: Elijah Craig bourbon');
    expect(noteLine('Stir.', { ...line, note: first.note }, resolved).notes).toBe('Stir.');
  });
});
