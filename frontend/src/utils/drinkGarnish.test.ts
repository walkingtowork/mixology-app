import { describe, expect, it } from 'vitest';
import type { GarnishType } from '../types/cocktails';
import { drinkGarnish, readGarnish } from './drinkGarnish';

describe('the automatic garnish', () => {
  it.each<[string, GarnishType | null]>([
    ['Orange peel', 'orange_peel'],
    ['Flamed orange peel', 'orange_peel'],
    ['Lemon twist', 'lemon_peel'],
    ['Twist of lemon', 'lemon_peel'],
    ['A twist', 'lemon_peel'],
    ['Expressed lemon oil & peel', 'lemon_peel'],
    ['Orange or lemon twist', 'orange_peel'],
    ['Orange slice', 'orange_wheel'],
    ['Lemon', 'lemon_wheel'],
    ['Lime wedge', 'lime_wheel'],
    ['Lime twist', 'lime_wheel'],
    ['Brandied cherry', 'cherry'],
    ['Blueberries & bundle of thyme', 'berry'],
    ['Three olives', 'olive'],
    ['Pineapple leaf', 'pineapple'],
    ['Mint sprig', 'herb'],
    ['Kaffir lime leaf', 'herb'],
    ['Cinnamon stick, Lemon twist with cloves', 'cinnamon'],
    ['Grated cinnamon', 'spice'],
    ['Grated nutmeg (could try ginger or chai syrup instead of simple?)', 'spice'],
    ['Grated lemon zest', 'lemon_peel'],
    ['Ground coffee + sweet potato chips', 'spice'],
    ['Three coffee beans', 'coffee_beans'],
    ['Heavy cream (layer on top)', 'cream'],
    ['Sugar rim', 'rim'],
    ['Cinnamon sugar rim', 'rim'],
    ['Salt', 'rim'],
    ['Salt rim, lime wedge', 'rim'],
  ])('%s', (text, garnish) => {
    expect(readGarnish(text)).toBe(garnish);
  });

  it('is the first one there is a picture of', () => {
    expect(readGarnish('Peach slices & sage leaves')).toBe('herb');
    expect(readGarnish('Strawberry slices & basil sprig')).toBe('herb');
  });

  it.each(['', 'None', 'No cherry', 'Candied ginger', 'Strawberry', 'Olive oil', 'Lemongrass'])('is nothing for "%s"', text => {
    expect(readGarnish(text)).toBeNull();
  });
});

describe("a drink's garnish", () => {
  it('is the chosen one, before the one written', () => {
    expect(drinkGarnish({ garnish: 'Lime wheel', garnish_art: 'cherry' })).toBe('cherry');
    expect(drinkGarnish({ garnish: 'Lime wheel', garnish_art: 'none' })).toBe('none');
    expect(drinkGarnish({ garnish: 'Lime wheel', garnish_art: '' })).toBe('lime_wheel');
  });

  it('is none when nothing is written', () => {
    expect(drinkGarnish({ garnish: null })).toBe('none');
  });
});
