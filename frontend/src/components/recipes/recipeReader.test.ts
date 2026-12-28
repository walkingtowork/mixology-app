import { describe, expect, it } from 'vitest';
import { readGlass, readMixed, readRecipe } from './recipeReader';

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
    expect(r.ingredients[0]).toMatchObject({ amount: 1, unit: null, rest: 'sugar cube' });   // no unit: left to fix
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
    ['Serve in a Nick and Nora glass', 'coupe', 'Nick and Nora'],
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
