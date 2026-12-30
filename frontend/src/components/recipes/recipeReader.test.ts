import { readGlass } from '../../utils/drinkGlass';
import { describe, expect, it } from 'vitest';
import { readMixed, readRecipe, readRecipes } from './recipeReader';

const PAPER_PLANE = `PAPER PLANE
Created by Sam Ross, 2008
3/4 oz bourbon
3/4 oz Aperol
3/4 oz Amaro Nonino
3/4 oz fresh lemon juice
Add all ingredients to a shaker with ice and shake until well chilled. Strain into a chilled coupe.
Garnish: none, or a tiny paper plane if you're feeling fun.`;

const WEBSITE = `# Sazerac Recipe

Ingredients
- 1 sugar cube
- 3 dashes Peychaud's bitters
- 2 oz rye whiskey
- Absinthe, to rinse

Instructions
1. Rinse a chilled old fashioned glass with absinthe and discard.
2. Muddle the sugar cube and bitters in a mixing glass, add the rye and ice, and stir.
3. Strain into the glass.
Garnish with a lemon peel.

https://example.com/sazerac`;

describe('reading a pasted recipe', () => {
  it('reads the name, ingredients, glass and method, and keeps the rest as notes', () => {
    const r = readRecipe(PAPER_PLANE);
    expect(r.name).toBe('Paper Plane');
    expect(r.ingredients.map(i => [i.amount, i.unit, i.rest])).toEqual([
      [0.75, 'oz', 'bourbon'], [0.75, 'oz', 'Aperol'], [0.75, 'oz', 'Amaro Nonino'], [0.75, 'oz', 'fresh lemon juice'],
    ]);
    expect(r).toMatchObject({ glass: 'coupe', glassFrom: 'chilled coupe', mixed: 'Shaken', garnish: '' });
    expect(r.notes).toBe([
      'Add all ingredients to a shaker with ice and shake until well chilled. Strain into a chilled coupe.',
      "Garnish: none, or a tiny paper plane if you're feeling fun.",
      'Created by Sam Ross, 2008',
    ].join('\n'));
  });

  it('reads amounts written as decimals, with or without the zero', () => {
    const r = readRecipe('Gimlet\n2 oz gin\n.75 oz lime juice\n0.5 oz simple syrup');
    expect(r.ingredients.map(i => [i.amount, i.rest])).toEqual([[2, 'gin'], [0.75, 'lime juice'], [0.5, 'simple syrup']]);
  });

  it('skips headings and list markers, and picks out the garnish and the link', () => {
    const r = readRecipe(WEBSITE);
    expect(r.name).toBe('Sazerac');
    expect(r.ingredients.map(i => i.line)).toEqual(['1 sugar cube', "3 dashes Peychaud's bitters", '2 oz rye whiskey']);
    expect(r.ingredients[0]).toMatchObject({ amount: 1, unit: 'whole', rest: 'sugar cube' });
    expect(r).toMatchObject({ garnish: 'A lemon peel', glass: 'old_fashioned', mixed: 'Stirred', sourceUrl: 'https://example.com/sazerac' });
    expect(r.notes.split('\n')).toEqual([
      'Absinthe, to rinse',
      'Rinse a chilled old fashioned glass with absinthe and discard.',
      'Muddle the sugar cube and bitters in a mixing glass, add the rye and ice, and stir.',
      'Strain into the glass.',
    ]);
  });

  it('reads a paste of only ingredient lines, leaving the name to fill in', () => {
    const r = readRecipe('2 oz gin\n¾ oz lime juice\n½ oz simple syrup');
    expect(r.name).toBe('');
    expect(r.ingredients).toHaveLength(3);
    expect(r.notes).toBe('');
  });

  it('takes a short unit-led line as an ingredient, but not a sentence that starts with one', () => {
    const r = readRecipe('Bijou\n1 oz gin\nrinse absinthe\nRinse a chilled coupe with absinthe and discard it.');
    expect(r.ingredients.map(i => i.rest)).toEqual(['gin', 'absinthe']);
    expect(r.notes).toBe('Rinse a chilled coupe with absinthe and discard it.');
  });

  it("doesn't take a sentence for the name", () => {
    expect(readRecipe('A bright, bitter sour from 2008.\n1 oz gin').name).toBe('');
    expect(readRecipe('Jungle Bird\n1½ oz rum').name).toBe('Jungle Bird');
  });

  it('finds nothing in text that has no ingredient lines', () => {
    expect(readRecipe('Just some thoughts about cocktails.').ingredients).toEqual([]);
  });
});

describe('reading the glass and method', () => {
  it.each([
    ['Strain into a chilled coupe.', 'coupe', 'chilled coupe'],
    ['Serve in a Nick and Nora glass', 'nick_nora', 'Nick and Nora'],
    ['Pour over ice in a highball', 'collins', 'highball'],
    ['Serve on the rocks', 'rocks', 'on the rocks'],
    ['Build in a tall Collins glass', 'collins', 'tall Collins'],
    ['Strain into a cocktail glass', 'martini', 'cocktail glass'],
    ['Top with champagne in a flute', 'champagne_flute', 'flute'],
  ])('reads "%s"', (text, glass, from) => {
    expect(readGlass(text)).toEqual({ glass, from });
  });

  it('finds no glass when none is named', () => {
    expect(readGlass('Shake and strain.')).toBeNull();
  });

  it('reads shaken or stirred, whichever comes first', () => {
    expect(readMixed('Shake hard, then stir in soda')).toBe('Shaken');
    expect(readMixed('Stirring is key; never shake')).toBe('Stirred');
    expect(readMixed('Build in the glass')).toBeNull();
  });
});

/** As video descriptions are written: links and chapters around the recipes. */
const VIDEO = `Three drinks for a cold night!
Get the bottles: https://example.com/shop

TIME STAMPS
Intro: 0:00
0:46 The history

THE ELK'S OWN RECIPE 1:29
1 oz. (30 ml) rye
3/4 oz. (22.5 ml) lemon juice
1 raw egg white OR 3/4 oz. aquafaba
Grated nutmeg for garnish

S’NO PROBLEM RECIPE (served hot) 6:15
1/2 oz. (15 ml) rum
2 oz. hot tea

THE SLOE GIN SOUR RECIPE 4:30
1.5 oz. (45 ml) sloe gin
12/ oz. (15 ml) egg white

THE TOOLS
My favorite mixing glass: https://example.com/glass
Bar spoon: https://example.com/spoon

Follow me: https://example.com/me`;

const NOTES = `# My drinks

## 1. Winter Welcome
**Ingredients:**
- 100 proof rye: 1.5 oz
- Angostura Bitters: 2 dashes

**Garnish:** Lemon twist

**Source:** https://example.com/winter

---

## 2. Gin Fizz
A light one.

- Gin: 2 oz
- Soda water: ~1 oz

Shake with ice

Optional
1 dash orange bitters`;

describe('reading several recipes from one paste', () => {
  it("finds each drink in a video's description, and leaves the rest out", () => {
    const drinks = readRecipes(VIDEO);
    expect(drinks.map(d => d.name)).toEqual(["The Elk's Own", 'S’no Problem', 'The Sloe Gin Sour']);
    expect(drinks[0].ingredients.map(i => [i.amount, i.unit, i.rest])).toEqual([[1, 'oz', 'rye'], [0.75, 'oz', 'lemon juice'], [1, 'whole', 'egg white']]);
    expect(drinks[0].garnish).toBe('Grated nutmeg');
    expect(drinks[2].ingredients).toHaveLength(2);   // the typo is kept, to be fixed
    expect(drinks.map(d => d.notes)).toEqual(['', '', '']);
  });

  it('reads notes with headings and the amount last, each with its own garnish and link', () => {
    const [welcome, fizz, ...more] = readRecipes(NOTES);
    expect(more).toEqual([]);
    expect(welcome).toMatchObject({ name: 'Winter Welcome', garnish: 'Lemon twist', sourceUrl: 'https://example.com/winter' });
    expect(welcome.ingredients.map(i => i.line)).toEqual(['1.5 oz 100 proof rye', '2 dashes Angostura Bitters']);
    expect(fizz.name).toBe('Gin Fizz');
    expect(fizz.ingredients.map(i => i.rest)).toEqual(['Gin', 'Soda water', 'orange bitters']);   // "Optional" isn't a drink
    expect(fizz.notes).toContain('Shake with ice');
    expect(fizz.notes).toContain('A light one.');
  });

  it('needs no blank lines between them', () => {
    const drinks = readRecipes('Daiquiri\n2 oz rum\n1 oz lime juice\nShake and strain\nNegroni\n1 oz gin\n1 oz Campari');
    expect(drinks.map(d => [d.name, d.ingredients.length])).toEqual([['Daiquiri', 2], ['Negroni', 2]]);
  });

  it('takes a name that starts with a number', () => {
    const drinks = readRecipes('Daiquiri\n2 oz rum\n1 oz lime juice\n\n3 Dots and a Dash\n2 oz rum\n½ oz falernum\n\n20th Century\n2 oz gin\n¾ oz lemon juice');
    expect(drinks.map(d => d.name)).toEqual(['Daiquiri', '3 Dots and a Dash', '20th Century']);
  });

  it.each([['one recipe', PAPER_PLANE], ['one from a website', WEBSITE], ['no recipe', 'Just some thoughts.']])('reads %s as it always has', (_, text) => {
    expect(readRecipes(text)).toEqual([readRecipe(text)]);
  });
});

describe('a line in the middle of a recipe that is hard to read', () => {
  const list = (line: string) => `GOLD RUSH
2 oz bourbon
¾ oz lemon juice

WHISKEY SMASH
3-4 mint leaves
${line}
2 oz bourbon
¾ oz simple syrup

WHISKEY SOUR
2 oz bourbon
¾ oz lemon juice`;
  const names = (text: string) => readRecipes(text).map(d => d.name);

  it('reads an amount in words as an ingredient', () => {
    const smash = readRecipes(list('Half a lemon (quartered)'))[1];
    expect(smash).toMatchObject({ name: 'Whiskey Smash', notes: 'Lemon: quartered' });
    expect(smash.ingredients.map(i => i.amount)).toEqual([3, 0.5, 2, 0.75]);
  });

  it("isn't taken for a drink's name, and is kept in the notes", () => {
    expect(names(list('Plenty of mint'))).toEqual(['Gold Rush', 'Whiskey Smash', 'Whiskey Sour']);
    expect(readRecipes(list('Plenty of mint'))[1].notes).toBe('Plenty of mint');
    expect(names(list('1 oz lime juice\nPlenty of mint'))).toEqual(['Gold Rush', 'Whiskey Smash', 'Whiskey Sour']);
  });

  it('still starts a new drink where a list leaves out the blank line', () => {
    expect(names('Gold Rush\n2 oz bourbon\n1 oz lemon juice\nDaiquiri\n2 oz rum\n1 oz lime juice')).toEqual(['Gold Rush', 'Daiquiri']);
  });
});

describe('shopping links', () => {
  const read = (line: string) => readRecipe(`Gold Rush\n2 oz bourbon\n1 oz lemon juice\nShake with ice.\n${line}`);

  it.each([
    'Featured glassware: https://amzn.to/3SRTomz',
    'Featured glassware: https://www.parchedpenguin.com/int/la...',
    'Featured glassware: TBA',
    'My workhorse double jigger: https://amzn.to/3lmmKrK',
    'Lowball glass: https://libbeyglass.pxf.io/9WEyoE (Use code ANDERS10 to get 10% off!)',
    'https://www.amazon.co.uk/dp/B000',
  ])('leaves out "%s"', line => {
    expect(read(line)).toMatchObject({ notes: 'Shake with ice.', sourceUrl: '' });
  });

  it.each([
    'Glass: Coupe',
    'Honey syrup recipe: https://example.com/honey-syrup',
    'Strain into a rocks glass.',
  ])('keeps "%s"', line => {
    expect(read(line).notes).toBe(`Shake with ice.\n${line}`);
  });

  it('keeps where the recipe came from', () => {
    expect(read('Source: https://example.com/gold-rush').sourceUrl).toBe('https://example.com/gold-rush');
    expect(read('https://www.youtube.com/watch?v=abc').sourceUrl).toBe('https://www.youtube.com/watch?v=abc');
  });
});
