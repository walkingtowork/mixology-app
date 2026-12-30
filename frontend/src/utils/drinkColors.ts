import type { DrinkColor, Unit } from '../types/cocktails';
import { fold } from './letters';

/*
 * What color a bottle and a drink are. A color the user chose always wins; otherwise a bottle's
 * is guessed from its name, then its category, and a drink takes the color of whichever
 * ingredient tints it most: how much of it there is, times how strongly it colors a drink.
 * Pure, so it's tested on its own.
 */

/** A drink color as CSS, or undefined for none, which leaves a picture its own colors. */
export const drinkVar = (color: DrinkColor | '' | null | undefined) =>
  color ? `var(--drink-${color})` : undefined;

/** A tile or disc holding a letter, tinted with a color; undefined for none, which leaves it plain.
 *  `over` is the CSS color the tint is mixed into. */
export const tintStyle = (color: DrinkColor | '' | null | undefined, over = 'var(--surface-raised)') =>
  color
    ? {
      background: `color-mix(in srgb, ${drinkVar(color)} 55%, ${over})`,
      color: 'var(--glass-ink)',
      // A faint edge, or a cream tile disappears into a cream page.
      outline: '1.5px solid color-mix(in srgb, var(--glass-ink) 16%, transparent)',
      outlineOffset: '-1.5px',
    }
    : undefined;

interface Tint {
  color: DrinkColor;
  /** How strongly an ounce colors a drink. Plain spirits are about 1, cream 5, a blue curaçao 8. */
  strength: number;
}

/** What an ingredient we know nothing about does to a drink: next to nothing. */
const PLAIN: Tint = { color: 'clear', strength: 0.15 };

type Rule = [pattern: RegExp, color: DrinkColor, strength: number];

/** By name, lower case without accents. The first match wins, so the particular come before the general. */
const NAME_RULES: Rule[] = [
  // Clear, whatever else the name says
  [/white creme de (cacao|menthe)|(dry|white|blanc|bianco) vermouth|\bvodka|maraschino|triple sec|cointreau|(light|white|silver|blanco) (rum|tequila)/, 'clear', 0.15],
  // A little of these colors the whole drink
  [/blue cura/, 'blue', 8],
  [/creme de menthe|green chartreuse|midori|melon liqueur/, 'green', 12],
  [/creme de mure|\bmure\b|blackberr|blueberr|cassis|violette|empress|butterfly pea|sloe/, 'berry', 8],
  [/hibiscus/, 'red', 3.5],
  [/grenadine|\brose\b(?!['’])|cranberr|raspberr|strawberr|watermelon|pink|pomegranate/, 'pink', 3.5],
  [/campari|tomato|bloody/, 'red', 5],
  [/peychaud/, 'red', 6],
  [/aperol/, 'orange', 4],
  [/chil[il]i? (amaro|liqueur)|cherry|red wine/, 'red', 2],
  [/\bport\b/, 'red', 3],
  [/\banko\b|red bean/, 'red', 1],
  [/verde|matcha|cucumber|yellow chartreuse/, 'green', 2],
  [/chartreuse/, 'green', 4],   // its bitters too
  [/cynar|vecchio|amaro|fernet|averna|jager/, 'coffee', 1.6],
  [/espresso|coffee|kahlua|mr black|cold brew/, 'coffee', 4],
  [/\bcola\b|\bcoke\b|root beer/, 'coffee', 1],
  [/cacao|chocolate liqueur/, 'coffee', 0.8],
  [/\b(cream|milk|baileys|half and half)\b|coconut cream/, 'cream', 5],
  [/orgeat/, 'cream', 1.5],
  [/egg white|aquafaba|\bfoam\b/, 'cream', 1],
  [/bitters/, 'whiskey', 4],
  [/vermouth|carpano|sherry|madeira/, 'whiskey', 1.6],
  [/grapefruit/, 'pink', 0.9],
  [/orange cura|kabosu|dry cura|orange juice|passion ?fruit|mango|peach|apricot/, 'orange', 1.2],
  [/orange liqueur|grand marnier/, 'orange', 0.5],
  [/limoncello/, 'lemon', 2],
  [/pineapple/, 'lemon', 1.5],
  [/umeshu/, 'honey', 1.5],
  [/honey/, 'honey', 1.2],
  [/banana|licor 43|benedictine|drambuie|lillet|falernum|cider|elderflower|st\.? germain/, 'honey', 1],
  [/ginger beer|ginger ale/, 'honey', 0.35],
  [/absinthe/, 'green', 1],
  [/(dark|black|aged|spiced|jamaican) rum|smith & cross/, 'whiskey', 1.8],
  [/anejo|reposado/, 'honey', 0.9],
  [/\brye\b|bourbon|whisk(e?y|ies)|scotch|cognac|brandy|calvados|appleton|miyagikyo/, 'whiskey', 1],
  [/\btea\b|\bchai\b|brown sugar|demerara|maple|molasses|cinnamon syrup/, 'whiskey', 1],
  [/\blemon\b|\byuzu\b/, 'lemon', 0.9],
  [/\blime\b/, 'lime', 0.6],
  [/prosecco|champagne|sparkling wine|\bcava\b|white wine|\bbeer\b/, 'lemon', 0.5],
];

/** By category, for a name that says nothing: "Montenegro" is an amaro and "Lagavulin 16" a scotch. */
const CATEGORY_RULES: Rule[] = [
  [/amari|aperitiv/, 'coffee', 1.6],
  [/dairy/, 'cream', 5],
  [/brandies/, 'whiskey', 1],
];

/** How strongly a color the user picked tints a drink, when it isn't what we'd have guessed. */
const CHOSEN_STRENGTH: Record<DrinkColor, number> = {
  clear: 0.15, cream: 5, lemon: 1, lime: 1, honey: 1, orange: 1.2, whiskey: 1,
  red: 4, pink: 3.5, berry: 8, blue: 8, green: 4, coffee: 2,
};

const OUNCES: Record<Unit, number> = {
  oz: 1, ml: 1 / 30, tbsp: 0.5, tsp: 1 / 6, barspoon: 1 / 6,
  dash: 0.03, spritz: 0.02, rinse: 0.03, drops: 0.01, pinch: 0, whole: 0.5,
};

/** The parts of an ingredient its color comes from, so one not saved yet has a color too. */
export interface Colorable {
  name: string;
  category?: { name: string } | null;
  color?: DrinkColor | '';
}

function findRule(rules: Rule[], text: string): Tint | null {
  const rule = rules.find(([pattern]) => pattern.test(text));
  return rule ? { color: rule[1], strength: rule[2] } : null;
}

function guess({ name, category }: Colorable): Tint {
  const byName = findRule(NAME_RULES, fold(name));
  if (byName || !category) return byName ?? PLAIN;
  const group = fold(category.name);
  return findRule(CATEGORY_RULES, group) ?? findRule(NAME_RULES, group) ?? PLAIN;
}

function tintOf(ingredient: Colorable): Tint {
  const guessed = guess(ingredient);
  const chosen = ingredient.color;
  if (!chosen || chosen === guessed.color) return guessed;
  return { color: chosen, strength: CHOSEN_STRENGTH[chosen] };
}

/** What a bottle is taken for when no color is chosen for it. */
export const guessedColor = (ingredient: Colorable): DrinkColor => guess(ingredient).color;

/** A bottle's color. */
export const ingredientColor = (ingredient: Colorable): DrinkColor => ingredient.color || guessedColor(ingredient);

export interface Measured {
  ingredient: Colorable;
  amount: number;
  unit: Unit;
}

/** The color ingredients make together, or '' when there are none. */
export function mixedColor(ingredients: Measured[]): DrinkColor | '' {
  const totals = new Map<DrinkColor, number>();
  for (const { ingredient, amount, unit } of ingredients) {
    const { color, strength } = tintOf(ingredient);
    totals.set(color, (totals.get(color) ?? 0) + amount * OUNCES[unit] * strength);
  }
  let most: DrinkColor | '' = '';
  for (const [color, total] of totals) if (!most || total > totals.get(most)!) most = color;
  return most;
}

/** A drink's color: the one chosen on its recipe, or what its ingredients make. */
export const drinkColor = (recipe: { color?: DrinkColor | ''; ingredients: Measured[] }): DrinkColor | '' =>
  recipe.color || mixedColor(recipe.ingredients);
