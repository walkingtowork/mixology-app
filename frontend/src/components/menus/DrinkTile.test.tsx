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

  it('with no glass is its letter, on a tile of its color', () => {
    const { container } = render(<DrinkTile recipe={recipe({ color: 'blue' })} />);
    expect(container).toHaveTextContent('N');
    expect(container.innerHTML).toContain(drinkVar('blue'));
  });

  it('with nothing in it yet is a plain tile', () => {
    const { container } = render(<DrinkTile recipe={recipe({ ingredients: [] })} />);
    expect(container.innerHTML).not.toContain('--drink-');
  });
});
