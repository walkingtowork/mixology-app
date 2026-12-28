import type { DrinkColor } from '../types/cocktails';

/** A drink colour as CSS, or undefined for none, which leaves a picture its own colours. */
export const drinkVar = (color: DrinkColor | '' | null | undefined) =>
  color ? `var(--drink-${color})` : undefined;
