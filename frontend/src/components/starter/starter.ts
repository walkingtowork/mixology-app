import type { StarterDrink } from '../../types/cocktails';

/* The starter bar's rules: what a drink still needs. Pure, so they're tested on their own. */

/** The names of a drink's ingredients that aren't ticked. */
export const missing = (drink: StarterDrink, have: ReadonlySet<string>) =>
  drink.ingredients.map(i => i.ingredient.name).filter(name => !have.has(name));

/** Ingredients are capitalized on the shelf; in a sentence only a brand is. */
const inSentence = (name: string) => (/^(Campari|Angostura)/.test(name) ? name : name.toLowerCase());

/** What to say under a drink: "Needs Campari, sweet vermouth". */
export const needs = (names: string[]) =>
  names.length ? `Needs ${names.map(inSentence).join(', ')}` : 'You can make this now';
