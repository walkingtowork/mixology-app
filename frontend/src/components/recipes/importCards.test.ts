import { describe, expect, it } from 'vitest';
import type { Ingredient } from '../../types/cocktails';
import { drinkName, readCard, startCards } from './importCards';
import { newLine } from './lineReader';

const BAR = [{ id: 1, name: 'Gin', category: null, stock_level: 100 } as Ingredient];
const DRINKS = 'Martini\n2 oz gin\n1 oz dry vermouth\n\nThe Gimlet\n2 oz gin\n1 oz lime cordial\n\nMartini\n3 oz gin\n1 dash orange bitters';

describe('which drinks start ticked', () => {
  it('leaves out ones you have, and a second one of the same name', () => {
    const ticked = (have: string[]) => startCards(DRINKS, new Set(have.map(drinkName)), BAR).map(c => c.ticked);
    expect(ticked([])).toEqual([true, true, false]);
    expect(ticked(['gimlet'])).toEqual([true, false, false]);
  });

  it("is none of a video's", () => {
    const cards = startCards(DRINKS, new Set(), BAR, { url: 'https://youtu.be/x', title: '' });
    expect(cards.map(c => c.ticked)).toEqual([false, false, false]);
  });
});

describe("what's wrong with a card", () => {
  const [card] = startCards(DRINKS, new Set(), BAR);

  it('is nothing when every line reads', () => {
    expect(readCard(card, BAR)).toMatchObject({ newNames: ['Dry vermouth'], toCheck: 0, problem: null, note: null });
  });

  it.each([
    ['no name', { name: ' ' }, 'Give it a name.'],
    ['no ingredients', { lines: [newLine()] }, 'Add at least one ingredient.'],
    ['an ingredient twice', { lines: [newLine('1 oz gin'), newLine('2 oz gin'), newLine()] }, 'Gin is listed twice. Combine it into one line.'],
  ])('is %s, said on the card', (_, change, note) => {
    expect(readCard({ ...card, ...change }, BAR)).toMatchObject({ toCheck: 1, problem: note, note });
  });

  it('is a line that needs a unit, which already shows on the card', () => {
    expect(readCard({ ...card, lines: [newLine('2 gin'), newLine()] }, BAR)).toMatchObject({ toCheck: 1, problem: 'Fix “2 gin”.', note: null });
  });
});
