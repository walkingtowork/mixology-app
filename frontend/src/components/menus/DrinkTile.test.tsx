import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Recipe } from '../../types/cocktails';
import { drinkVar } from '../../utils/drinkColors';
import DrinkTile from './DrinkTile';

const recipe = (extra: Partial<Recipe>) => ({
  name: 'Negroni', glass: null, color: '',
  ingredients: [{ id: 1, amount: 1, unit: 'oz', ingredient: { name: 'Campari' } }],
  ...extra,
}) as unknown as Recipe;

describe('a drink on its tile', () => {
  it('colors what is in the glass', () => {
    const { container } = render(<DrinkTile recipe={recipe({ glass: 'rocks' })} />);
    expect(container.querySelector('svg')?.innerHTML).toContain(drinkVar('red'));
  });

  it('is in the automatic glass when none is chosen', () => {
    const drawn = (extra: Partial<Recipe>) => render(<DrinkTile recipe={recipe(extra)} />).container.innerHTML;
    expect(drawn({ notes: 'Strain into a coupe' })).toBe(drawn({ glass: 'coupe' }));
    expect(drawn({ notes: 'Strain into a coupe', glass: 'collins' })).toBe(drawn({ glass: 'collins' }));
  });

  it('with nothing in it yet is a glass in its own colors', () => {
    const { container } = render(<DrinkTile recipe={recipe({ ingredients: [] })} />);
    expect(container.innerHTML).not.toContain('--drink-');
  });
});
