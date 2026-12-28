import theme from '../styles/theme.css?raw';
import { describe, expect, it } from 'vitest';
import { DRINK_COLORS } from '../types/cocktails';
import { drinkVar } from './drinkColors';

describe('drinkVar', () => {
  it.each(DRINK_COLORS)('$label is a color in the theme', ({ value }) => {
    expect(theme).toContain(`${drinkVar(value)?.slice(4, -1)}:`);
  });

  it('leaves a picture its own colors when none is chosen', () => {
    expect(drinkVar('')).toBeUndefined();
  });
});
