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
  tbsp: 'tbsp', tbsps: 'tbsp', tbs: 'tbsp', tablespoon: 'tbsp', tablespoons: 'tbsp',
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
/** The rest of a range with its unit written twice: "½ oz - ¾ oz lime juice", once the "½ oz" is off. */
const RANGE_END_RE = new RegExp(String.raw`^(?:-|–|to)\s*${NUMBER}\s*(?:${UNIT_PATTERN})\b\.?`, 'i');

/** Things a recipe counts instead of measuring, by their last word: "1 egg", "2 sugar cubes".
 *  Anything else still needs a unit, so "2 lime juice" is caught; "1 whole ..." counts anything. */
const COUNTED = new Set([
  'egg', 'yolk', 'cube', 'stick', 'slice', 'wedge', 'wheel', 'sprig', 'leaf', 'twist', 'peel', 'bean', 'pod', 'clove',
  'strawberry', 'raspberry', 'blackberry', 'blueberry', 'cherry', 'olive', 'grape', 'lemon', 'lime', 'orange',
  'grapefruit', 'apple', 'pear', 'peach', 'plum', 'fig', 'date', 'banana', 'kumquat', 'cucumber', 'jalapeno', 'chili',
  'chile', 'onion', 'tomato', 'marshmallow', 'anise',
]);
const PIECE_OF_RE = /^(?:slice|piece|wedge|wheel|sprig|lea(?:f|ve)|stick|cube|twist|peel|scoop)s? of /i;
const SIZE_RE = /^(?:(?:whole|raw|ripe|fresh|large|medium|small)\s+)+/i;

/** "strawberries" → "strawberry", "mint leaves" → "mint leaf": the last word, as the bar names it. */
const singular = (name: string) => name
  .replace(/leaves$/i, 'leaf')
  .replace(/ies$/i, 'y')
  .replace(/(ch|sh|to)es$/i, '$1')
  .replace(/([^s])s$/i, '$1');

/** The name of something counted, one of them, or null if it's something that's measured. */
function countedName(text: string): string | null {
  if (!/^\p{L}/u.test(text)) return null;
  // "egg white OR ¾ oz aquafaba": the first choice
  const name = text.replace(SIZE_RE, '').replace(/\s+or\s+.*$/i, '').replace(/\s*[*†]+$/, '').trim();
  if (PIECE_OF_RE.test(name)) return name;
  const one = singular(name);
  return COUNTED.has(fold(one).split(/\s+/).at(-1)!) || /\begg white$/i.test(one) ? one : null;
}

const WORD_NUMBERS: Record<string, number> = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
};
const HALF_RE = /^(?:(?:a|one)\s+)?(half|quarter)\s+(?:of\s+)?(?:(?:a|an|one)\s+)?/i;
const WORD_NUMBER_RE = new RegExp(String.raw`^(${Object.keys(WORD_NUMBERS).join('|')})(\s+and\s+a\s+half)?\s+`, 'i');

/** An amount in words as a number: "Half a lemon" is "0.5 lemon", "two dashes bitters" "2 dashes
 *  bitters". Only before a unit or something counted: "One of a Kind" and "Half Moon" are names. */
function wordsToNumber(text: string): string {
  const half = text.match(HALF_RE);
  const whole = half ? null : text.match(WORD_NUMBER_RE);
  const match = half ?? whole;
  if (!match) return text;
  const rest = text.slice(match[0].length);
  if (!UNIT_RE.test(rest) && !countedName(rest)) return text;
  const amount = half
    ? (half[1].toLowerCase() === 'half' ? 0.5 : 0.25)
    : WORD_NUMBERS[whole![1].toLowerCase()] + (whole![2] ? 0.5 : 0);
  return `${amount} ${rest}`;
}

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

/** How to prepare it, after its name: "lemon slices cut in 1/2", "½ lemon, sliced into 8ths". Without
 *  a comma it has to read as an instruction, so "fresh sliced ginger" is still a name. */
const PREP_WORDS = '(?:cut|sliced|halved|quartered|peeled|pitted|seeded|deseeded|hulled|muddled|torn|chopped|diced|crushed|smashed|trimmed)';
const PREP_RE = new RegExp(String.raw`(?:\s*,\s*(?:(?:thinly|finely|roughly|lightly|gently)\s+)?${PREP_WORDS}\b|\s+${PREP_WORDS}(?=\s*(?:$|,|(?:in|into|and|with|thin|thinly|lengthwise|crosswise)\b))|[\s,]+(?:(?:with\s+)?(?:the\s+)?seeds?\s+removed|(?:and\s+)?remove\s+(?:the\s+)?seeds?)\b).*$`, 'i');
/** The same amount again in another unit, "(60 ml)" or "(about 22 ml)", or a link: nothing to keep. */
const SAME_AMOUNT_RE = new RegExp(String.raw`^\s*(?:about|approx\.?|roughly|~|≈)?\s*${NUMBER}(?:\s*(?:-|–|to)\s*${NUMBER})?\s*(?:${UNIT_PATTERN}|g|grams?)\b|^\s*(?:about|approx(?:imately|\.)?)\s*$|https?:`, 'i');

/** A line without what it says about preparing the ingredient, and those words. */
export function splitPrep(line: string): { line: string; prep: string } {
  const asides: string[] = [];
  const bare = line.replace(/\(([^)]*)\)/g, (_, aside: string) => {
    if (aside.trim() && !SAME_AMOUNT_RE.test(aside)) asides.push(aside.trim());
    return ' ';
  }).replace(/\s+/g, ' ').trim();
  const at = bare.search(PREP_RE);
  if (at <= 0) return { line: bare, prep: asides.join(', ') };
  return { line: bare.slice(0, at), prep: [bare.slice(at).replace(/^[\s,]+/, ''), ...asides].join(', ') };
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Those words as a line for the recipe's notes, "Lemon slices: cut in 1/2, remove seeds", or ''. */
export function prepNote(text: string): string {
  const { line, prep } = splitPrep(text);
  const name = wordsToNumber(line.replace(/^\s*(?:[-*•·]|\d+[.)])\s+/, '')).replace(AMOUNT_RE, '').trim().replace(UNIT_RE, '').replace(/^\s*of\s+/i, '').replace(SIZE_RE, '').trim();
  return prep && name ? `${capital(name)}: ${prep}` : '';
}

/** Notes with a line added, unless they already say it. */
export const addNote = (notes: string, note: string) =>
  (!note || notes.includes(note) ? notes : [notes.trimEnd(), note].filter(Boolean).join('\n'));

/** Notes without a line, if they still have it. */
export const dropNote = (notes: string, note: string | undefined) =>
  (note ? notes.split('\n').filter(l => l !== note).join('\n') : notes);

export interface ReadLine {
  /** null when the line doesn't start with one. A unit with no amount ("rinse absinthe") reads as 1. */
  amount: number | null;
  unit: Unit | null;
  /** What's left: the ingredient as written. */
  rest: string;
}

/** Splits a line into amount, unit and the ingredient's name as written. */
export function readLine(line: string): ReadLine {
  let text = wordsToNumber(splitPrep(line).line
    .replace(/^\s*(?:[-*•·]|\d+[.)])\s+/, '')   // a bullet or list number
    .trim());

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
    text = text.slice(unitMatch[0].length).trim().replace(RANGE_END_RE, '').trim();
    if (amount === null) amount = 1;
  } else if (amount !== null) {
    const counted = countedName(text) ?? (/^whole\s+\p{L}/iu.test(text) ? singular(text.replace(SIZE_RE, '')) : null);
    if (counted) {
      unit = 'whole';
      text = counted;
    }
  }

  // "of" after a unit: "a barspoon of maraschino"
  text = text.replace(/^of\s+/i, '').trim();
  return { amount, unit, rest: text };
}

/** Words that describe an ingredient without naming it: "fresh lime juice" is "Lime juice". */
const FILLER = new Set(['fresh', 'freshly', 'squeezed', 'chilled', 'good', 'quality', 'good-quality', 'premium', 'your', 'favorite', 'favourite', 'preferred', 'homemade', 'house', 'a', 'an', 'the', 'of']);

const words = (s: string) => fold(s).split(/[^\p{L}\p{N}]+/u).filter(w => w && !FILLER.has(w)).map(singular);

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

/** Words that make something a different ingredient, not a kind of the same one: sloe gin isn't
 *  gin, honey ginger syrup isn't honey syrup, an egg isn't an egg white, and four slices of lemon
 *  aren't four lemons. */
const DIFFERENT = [
  'sloe', 'ginger', 'coconut', 'white', 'yolk',
  'slice', 'wedge', 'wheel', 'sprig', 'leaf', 'twist', 'peel', 'stick', 'cube', 'bean', 'pod', 'clove',
];
/** "White" only counts with an egg: white rum is still rum. */
const isDifferent = (written: string, ingredient: Ingredient) => {
  // Stopped inside a word, it's still being typed: "honey gi" on its way to "Honey ginger syrup".
  const [typed, whole] = [fold(written.trim()), fold(ingredient.name)];
  if (whole.startsWith(typed) && /^\p{L}/u.test(whole.slice(typed.length))) return false;
  const a = words(written);
  const b = words(ingredient.name);
  return DIFFERENT.some(w => a.includes(w) !== b.includes(w) && (w !== 'white' || (a.includes('egg') && b.includes('egg'))));
};

/** Poured, never counted: half a lime isn't half a lime juice. */
const POURED_RE = /\b(juice|syrup|liqueur|cordial|bitters|puree|soda|water)\b/i;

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
  /** Counts only while the line still names it: typing something else is a new choice. */
  from?: CommittedAs;
}

/** What a line was last committed as, and the words it came from ("Bourbon", "Elijah Craig Small
 *  Batch bourbon"), so the choice between them stays open until the recipe is saved. */
export interface CommittedAs {
  name: string;
  written: string;
}

/** One option for what a line names: a bar ingredient, or a new one by the name typed. */
export type LineOption = { kind: 'ingredient'; ingredient: Ingredient } | { kind: 'new'; name: string };

export interface ResolvedLine extends ReadLine {
  /** The ingredient in the words it was first written in, which `rest` loses once committed. */
  written: string;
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
  const from = line.from && fold(singular(line.from.name)) === fold(singular(name)) ? line.from : null;
  const written = from?.written ?? name;
  let options: LineOption[] = matchIngredients(written, ingredients, usedElsewhere)
    .map(ingredient => ({ kind: 'ingredient' as const, ingredient }));
  // A new ingredient takes a capital like the rest of the bar ("Lemon juice"); the rest is as written.
  if (written && !exactIngredient(written, ingredients)) {
    const asNew: LineOption = { kind: 'new', name: capital(written) };
    const best = options[0];
    if (best?.kind === 'ingredient' && (isDifferent(written, best.ingredient)
      || (read.unit === 'whole' && POURED_RE.test(best.ingredient.name) && !POURED_RE.test(written)))) options.unshift(asNew);
    else options.push(asNew);
  }

  // What it was committed as comes first, whatever its first words match best.
  if (from) {
    const made = exactIngredient(from.name, ingredients);
    if (!made || !usedElsewhere.has(made.id)) {
      const own: LineOption = made ? { kind: 'ingredient', ingredient: made } : { kind: 'new', name: from.name };
      options = [own, ...options.filter(o => fold(optionName(o)) !== fold(optionName(own)))];
    }
  }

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
  else if (read.unit === null) error = 'Add a unit after the amount: oz, ml, dash… or “whole” for something you count.';
  else if (!(read.amount !== null && read.amount > 0)) error = 'The amount has to be more than 0.';
  else if (!chosen) error = 'Choose an ingredient.';
  return { ...read, written, options, chosen, error };
}

/** An ingredient line in the editor. `key` keeps React's identity across edits and removals. */
export interface Line extends LineInput {
  key: string;
  /** What it has put in the recipe's notes about the bottle (bottleNote), to take out if that changes. */
  note?: string;
}

let nextKey = 0;
export const newLine = (text = '', pinnedId: number | null = null, kept: Pick<Line, 'from' | 'note'> = {}): Line =>
  ({ key: `line-${++nextKey}`, text, pinnedId, choice: 0, ...kept });

/**
 * Each line read, with what the recipe's other lines already use left out: the committed ones,
 * and for a loose match, any ingredient another line names outright or an earlier one matched. So
 * "blended scotch" and "Islay scotch" don't both turn into Scotch.
 */
export function resolveLines(lines: Line[], ingredients: Ingredient[]): ResolvedLine[] {
  const pinnedElsewhere = lines.map(line => new Set(
    lines.filter(other => other.key !== line.key && other.pinnedId).map(other => other.pinnedId!),
  ));
  const resolved = lines.map((line, i) => resolveLine(line, ingredients, pinnedElsewhere[i]));
  const outright = resolved.map((r, i) => Boolean(lines[i].pinnedId)
    || (r.chosen?.kind === 'ingredient' && namesIngredient(r.rest, r.chosen.ingredient)));
  const taken = new Set(resolved.flatMap((r, i) => (outright[i] && r.chosen?.kind === 'ingredient' ? [r.chosen.ingredient.id] : [])));
  return resolved.map((r, i) => {
    if (outright[i] || r.chosen?.kind !== 'ingredient') return r;
    const again = taken.has(r.chosen.ingredient.id)
      ? resolveLine(lines[i], ingredients, new Set([...pinnedElsewhere[i], ...taken])) : r;
    if (again.chosen?.kind === 'ingredient') taken.add(again.chosen.ingredient.id);
    return again;
  });
}

/** The name a chosen option shows. */
export const optionName = (o: LineOption) => (o.kind === 'ingredient' ? o.ingredient.name : o.name);

/** The bottle a recipe asked for, when a broader ingredient stands in for it, as a line for the
 *  notes: "Bourbon: Elijah Craig Small Batch bourbon". '' when the ingredient's name says it all. */
export function bottleNote(chosen: LineOption | null, written: string): string {
  if (chosen?.kind !== 'ingredient') return '';
  // These describe a syrup or a spirit without saying which one it is.
  const known = new Set([...words(chosen.ingredient.name), 'rich', 'simple', 'whiskey', 'whisky']);
  return words(written).some(w => !known.has(w)) ? `${chosen.ingredient.name}: ${capital(written)}` : '';
}

/** Notes brought up to date with a line, and what the line has put there now. The bottle is only
 *  added when it changes, so one you deleted stays deleted. */
export function noteLine(notes: string, line: Line, resolved: ResolvedLine): { notes: string; note: string } {
  const note = bottleNote(resolved.chosen, resolved.written);
  const next = note === (line.note ?? '') ? notes : addNote(dropNote(notes, line.note), note);
  return { notes: addNote(next, prepNote(line.text)), note };
}

/** How a committed line is written back out: "¾ oz Lime juice", "1 Egg". It must read back the
 *  same, so something counted that we wouldn't know is keeps the word: "1 whole Star fruit". */
export const writeLine = (amount: number, unit: Unit, name: string, format: (n: number) => string) =>
  `${format(amount)} ${unit === 'whole' && countedName(name) === name ? '' : `${unit} `}${name}`;
