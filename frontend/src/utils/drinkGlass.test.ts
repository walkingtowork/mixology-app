import { describe, expect, it } from 'vitest';
import type { GlassType, Unit } from '../types/cocktails';
import { autoGlass, drinkGlass } from './drinkGlass';

/** "2 oz gin; 1 whole egg" as ingredients. */
const pour = (list: string) => list.split(';').map(text => {
  const [amount, unit, ...name] = text.trim().split(' ');
  return { amount: Number(amount), unit: unit as Unit, ingredient: { name: name.join(' ') } };
});
const auto = (name: string, list: string, notes = '') => autoGlass({ name, notes, ingredients: pour(list) });

describe('the automatic glass', () => {
  it.each<[string, string, GlassType]>([
    ['Hot Toddy', '2 oz whiskey; 4 oz hot water', 'irish_coffee'],
    ['Irish Coffee', '1.5 oz Irish whiskey; 4 oz coffee; 1 oz cream', 'irish_coffee'],
    ['French 75', '1 oz gin; .5 oz lemon juice; 3 oz champagne', 'champagne_flute'],
    ['Moscow Mule', '2 oz vodka; .5 oz lime juice; 4 oz ginger beer', 'collins'],
    ['Ranch Water', '2 oz tequila; 1 oz lime juice; 4 oz sparkling water', 'collins'],
    ['Screwdriver', '2 oz vodka; 4 oz orange juice', 'collins'],
    ['Rum Old Fashioned', '2 oz rum; 2 dash bitters', 'old_fashioned'],
    ['Espresso Martini', '2 oz vodka; 1 oz espresso', 'martini'],
    ['Piña Colada', '2 oz rum; 1.5 oz coconut cream; 3 oz pineapple juice', 'hurricane'],
    ['Mai Tai', '2 oz rum; 1 oz lime juice; .5 oz orgeat', 'tiki_mug'],
    ['Daiquiri', '2 oz rum; 1 oz lime juice', 'coupe'],
    ['Manhattan', '2 oz rye; 1 oz sweet vermouth', 'nick_nora'],
    ['Negroni', '1 oz gin; 1 oz Campari; 1 oz sweet vermouth', 'rocks'],
    ['Rusty Nail', '2 oz scotch; .75 oz Drambuie', 'rocks'],
  ])('%s', (name, list, glass) => {
    expect(auto(name, list)).toBe(glass);
  });

  it.each<[string, string, string, GlassType]>([
    ['the glass the method names, before any rule', 'Gin Fizz', 'Strain into a chilled coupe', 'coupe'],
    ['rocks when served over ice', 'Daiquiri', 'Strain over fresh ice', 'rocks'],
    ['still tall over ice, when the name says so', 'Gin Fizz', 'Strain over ice', 'collins'],
  ])('is %s', (_, name, notes, glass) => {
    expect(auto(name, '2 oz gin; 1 oz lime juice', notes)).toBe(glass);
  });

  it.each([
    ['Hot Honey Sour', '2 oz bourbon; 1 oz lemon juice; 1 oz hot honey', 'Shake with ice'],
    ['Spicy Marg', '2 oz tequila; 1 oz lime juice; 1 dash hot sauce', ''],
    ['Iced Tea Sour', '2 oz bourbon; 3 oz black tea; 1 oz lemon juice', 'Shake with ice'],
  ])("doesn't take %s for a hot drink", (name, list, notes) => {
    expect(auto(name, list, notes)).toBe('coupe');
  });

  it('reads the category of a bottle whose name says nothing', () => {
    const cinzano = { amount: 1, unit: 'oz' as Unit, ingredient: { name: 'Cinzano Rosso', category: { name: 'Vermouth' } } };
    expect(autoGlass({ name: 'Rob Roy', ingredients: [cinzano] })).toBe('nick_nora');
  });

  it('is rocks for a drink with nothing in it yet', () => {
    expect(autoGlass({ name: '', notes: null, ingredients: [] })).toBe('rocks');
  });

  it('gives way to a chosen glass', () => {
    const drink = { name: 'Daiquiri', ingredients: pour('2 oz rum; 1 oz lime juice') };
    expect(drinkGlass({ ...drink, glass: 'shot' })).toBe('shot');
    expect(drinkGlass({ ...drink, glass: '' })).toBe('coupe');
  });
});
