import type { Ingredient, Unit } from '../../types/cocktails';
import { fold } from '../../utils/letters';

/*
 * Reads an ingredient line written the way recipes are written: "¾ oz lime juice",
 * "1 1/2 oz rye", ".5 oz gin", "2 dashes Angostura", "barspoon of maraschino", "rinse absinthe".
 * The amount and unit come off the front; the rest is matched against the user's bar.
 *
 * Used by the recipe editor, one line at a time, and later by paste-to-import, a whole
 * recipe at a time (design/redesign-spec.md, Paste to import). Pure functions, tested in
 * lineReader.test.ts.
 */

const UNICODE_FRACTIONS: Record<string, number> = {
  '¼': 0.25, '½': 0.5, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125, '⅜': 0.375, '⅝': 0.625, '⅞': 0.875,
};

/** Every way a unit is written, folded to lower case, mapped to the unit the app stores. */
const UNIT_WORDS: Record<string, Unit> = {
  oz: 'oz', ozs: 'oz', ounce: 'oz', ounces: 'oz', 'fl oz': 'oz', 'fl. oz': 'oz', 'fl.oz': 'oz',
  ml: 'ml', millilitre: 'ml', millilitres: 'ml', milliliter: 'ml', milliliters: 'ml',
  tsp: 'tsp', teaspoon: 'tsp', teaspoons: 'tsp',
  tbsp: 'tbsp', tablespoon: 'tbsp', tablespoons: 'tbsp',
  barspoon: 'barspoon', barspoons: 'barspoon', 'bar spoon': 'barspoon', 'bar spoons': 'barspoon', bsp: 'barspoon',
  dash: 'dash', dashes: 'dash',
  drop: 'drops', drops: 'drops',
  spritz: 'spritz', spritzes: 'spritz', spray: 'spritz', sprays: 'spritz',
  rinse: 'rinse',
  pinch: 'pinch', pinches: 'pinch',
};

/** Centilitres are common in European recipes; stored as millilitres. */
const CL_WORDS = new Set(['cl', 'centilitre', 'centilitres', 'centiliter', 'centiliters']);

/** Longest first, so "fl oz" wins over "oz" and "bar spoons" over "bar spoon". */
const UNIT_PATTERN = [...Object.keys(UNIT_WORDS), ...CL_WORDS]
  .sort((a, b) => b.length - a.length)
  .map(w => w.replace(/[.]/g, '\\.').replace(/ /g, '\\s+'))
  .join('|');

// Mixed and plain fractions first, so "3/4" isn't read as 3 followed by "/4".
const NUMBER = String.raw`(?:\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?(?:\s*[¼½¾⅓⅔⅛⅜⅝⅞])?|[.,]\d+|[¼½¾⅓⅔⅛⅜⅝⅞])`;
const AMOUNT_RE = new RegExp(String.raw`^(${NUMBER})(?:\s*(?:-|–|to)\s*${NUMBER})?`, 'i');
const UNIT_RE = new RegExp(String.raw`^(${UNIT_PATTERN})\b\.?`, 'i');

function parseNumber(text: string): number | null {
  const t = text.trim().replace(',', '.');
  const mixed = t.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
  const fraction = t.match(/^(\d+)\/(\d+)$/);
  if (fraction) return Number(fraction[2]) === 0 ? null : Number(fraction[1]) / Number(fraction[2]);
  const withGlyph = t.match(/^(\d+(?:\.\d+)?)?\s*([¼½¾⅓⅔⅛⅜⅝⅞])$/);
  if (withGlyph) return Number(withGlyph[1] ?? 0) + UNICODE_FRACTIONS[withGlyph[2]];
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

export interface ReadLine {
  /** null when the line doesn't start with one. A unit with no amount ("rinse absinthe") reads as 1. */
  amount: number | null;
  unit: Unit | null;
  /** What's left: the ingredient as written. */
  rest: string;
}

/** Splits a line into amount, unit and the ingredient's name as written. */
export function readLine(line: string): ReadLine {
  let text = line
    .replace(/^\s*(?:[-*•·]|\d+[.)])\s+/, '')   // a bullet or list number
    .replace(/\([^)]*\)/g, ' ')                 // "(about 22 ml)", "(optional)"
    .replace(/\s+/g, ' ')
    .trim();

  let amount: number | null = null;
  const amountMatch = text.match(AMOUNT_RE);
  if (amountMatch) {
    amount = parseNumber(amountMatch[1]);   // a range ("1-2 dashes") reads as its first number
    text = text.slice(amountMatch[0].length).trim();
  }

  let unit: Unit | null = null;
  const unitMatch = text.match(UNIT_RE);
  if (unitMatch) {
    const word = unitMatch[1].toLowerCase().replace(/\s+/g, ' ');
    if (CL_WORDS.has(word)) {
      unit = 'ml';
      if (amount !== null) amount = Math.round(amount * 10 * 100) / 100;
    } else {
      unit = UNIT_WORDS[word];
    }
    text = text.slice(unitMatch[0].length).trim();
    if (amount === null) amount = 1;
  }

  // "of" after a unit: "a barspoon of maraschino"
  text = text.replace(/^of\s+/i, '').trim();
  return { amount, unit, rest: text };
}

/** Words that describe an ingredient without naming it: "fresh lime juice" is "Lime juice". */
const FILLER = new Set(['fresh', 'freshly', 'squeezed', 'chilled', 'good', 'quality', 'good-quality', 'premium', 'your', 'favorite', 'favourite', 'preferred', 'homemade', 'house', 'a', 'an', 'the', 'of']);

const words = (s: string) => fold(s).split(/[^\p{L}\p{N}]+/u).filter(w => w && !FILLER.has(w));

/** How well a written name matches an ingredient: higher is better, 0 is no match. */
function score(written: string, ingredient: Ingredient): number {
  const a = fold(written.trim());
  const b = fold(ingredient.name);
  if (!a) return 0;
  if (a === b) return 100;
  const wa = words(written);
  const wb = words(ingredient.name);
  if (wa.length && wa.join(' ') === wb.join(' ')) return 95;
  if (b.startsWith(a)) return 80;
  // Every written word appears in the ingredient's name (as a word or the start of one).
  const covered = wa.filter(w => wb.some(x => x.startsWith(w))).length;
  if (wa.length && covered === wa.length) return 60 + Math.min(wa.length, 5);
  if (b.includes(a)) return 50;
  // Every word of the ingredient's name appears in what was written: "lime juice, strained".
  const reverse = wb.filter(w => wa.includes(w)).length;
  if (wb.length && reverse === wb.length) return 40 + Math.min(wb.length, 5);
  return 0;
}

/**
 * The user's ingredients that could be the one written, best first. `exclude` leaves out ones
 * already used on another line of the same recipe.
 */
export function matchIngredients(written: string, ingredients: Ingredient[], exclude: ReadonlySet<number> = new Set()): Ingredient[] {
  return ingredients
    .filter(i => !exclude.has(i.id))
    .map(i => ({ i, s: score(written, i) }))
    .filter(x => x.s > 0)
    .sort((x, y) => y.s - x.s || x.i.name.length - y.i.name.length || x.i.name.localeCompare(y.i.name))
    .map(x => x.i);
}

/**
 * Whether what was written names this ingredient outright, give or take case, accents and
 * words like "fresh": "fresh lime juice" is Lime juice. Anything looser is only a close match.
 */
export const namesIngredient = (written: string, ingredient: Ingredient) => score(written, ingredient) >= 95;

/** The ingredient written exactly (ignoring case and accents), if the bar has one. */
export const exactIngredient = (written: string, ingredients: Ingredient[]) =>
  ingredients.find(i => fold(i.name) === fold(written.trim())) ?? null;

/** An ingredient line in the editor: what was typed, and the ingredient chosen for it. */
export interface LineInput {
  text: string;
  /** Set once a line is committed, so it keeps its ingredient while its name is unchanged. */
  pinnedId: number | null;
  /** Which of the options the arrow keys have moved to: 0 is the best match. */
  choice: number;
}

/** One option for what a line names: a bar ingredient, or a new one by the name typed. */
export type LineOption = { kind: 'ingredient'; ingredient: Ingredient } | { kind: 'new'; name: string };

export interface ResolvedLine extends ReadLine {
  /** What the line could name, best first; the arrow keys move through these. */
  options: LineOption[];
  /** The option the line names now, if any. */
  chosen: LineOption | null;
  /** Why the line can't be saved yet, or null. A blank line has no error. */
  error: string | null;
}

/**
 * Reads a line and works out what it names. `usedElsewhere` holds ingredients on the
 * recipe's other lines: a recipe lists an ingredient once (the backend refuses a repeat too).
 */
export function resolveLine(line: LineInput, ingredients: Ingredient[], usedElsewhere: ReadonlySet<number>): ResolvedLine {
  const read = readLine(line.text);
  const name = read.rest;
  const exact = exactIngredient(name, ingredients);
  const options: LineOption[] = matchIngredients(name, ingredients, usedElsewhere)
    .map(ingredient => ({ kind: 'ingredient' as const, ingredient }));
  // A new ingredient takes a capital like the rest of the bar ("Lemon juice"); the rest is as written.
  if (name && !exact) options.push({ kind: 'new', name: name.charAt(0).toUpperCase() + name.slice(1) });

  const pinned = line.pinnedId ? ingredients.find(i => i.id === line.pinnedId) : undefined;
  const keepPin = pinned && fold(pinned.name) === fold(name) && !usedElsewhere.has(pinned.id);
  const chosen: LineOption | null = keepPin
    ? { kind: 'ingredient', ingredient: pinned }
    : options.length ? options[((line.choice % options.length) + options.length) % options.length] : null;

  let error: string | null = null;
  if (!line.text.trim()) error = null;
  else if (!name) error = 'Name the ingredient after the amount.';
  else if (exact && usedElsewhere.has(exact.id)) error = `${exact.name} is already in this recipe.`;
  else if (read.amount === null && read.unit === null) error = 'Start with an amount and unit, like "1 oz".';
  else if (read.unit === null) error = 'Add a unit after the amount: oz, ml, dash, barspoon…';
  else if (!(read.amount !== null && read.amount > 0)) error = 'The amount has to be more than 0.';
  else if (!chosen) error = 'Choose an ingredient.';
  return { ...read, options, chosen, error };
}

/** An ingredient line in the editor. `key` keeps React's identity across edits and removals. */
export interface Line extends LineInput {
  key: string;
}

let nextKey = 0;
export const newLine = (text = '', pinnedId: number | null = null): Line =>
  ({ key: `line-${++nextKey}`, text, pinnedId, choice: 0 });

/** Each line read, with what the recipe's other committed lines already use left out. */
export function resolveLines(lines: Line[], ingredients: Ingredient[]): ResolvedLine[] {
  return lines.map(line => {
    const usedElsewhere = new Set(
      lines.filter(other => other.key !== line.key && other.pinnedId).map(other => other.pinnedId!),
    );
    return resolveLine(line, ingredients, usedElsewhere);
  });
}

/** The name a chosen option shows. */
export const optionName = (o: LineOption) => (o.kind === 'ingredient' ? o.ingredient.name : o.name);

/** How a committed line is written back out: "¾ oz Lime juice". */
export const writeLine = (amount: number, unit: Unit, name: string, format: (n: number) => string) =>
  `${format(amount)} ${unit} ${name}`;
