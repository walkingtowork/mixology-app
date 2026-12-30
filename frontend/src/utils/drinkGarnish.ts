import type { GarnishType } from '../types/cocktails';
import { fold } from './letters';

/*
 * What a drink's garnish is drawn as. A picture the user chose always wins; otherwise it's the first
 * thing the written garnish names that there is a picture of, and a plain glass when there is none.
 * Pure, so it's tested on its own.
 */

const PEEL = /\b(peels?|twists?|zest|oils?|swaths?|rinds?|ribbons?)\b/;
const CUT = /\b(wheels?|slices?|wedges?|half|halves|rounds?)\b/;

/** All text is lower case without accents. The first match wins, so the particular come first. */
const RULES: [RegExp, GarnishType][] = [
  [/\brim(med)?\b|^(\w+ )?(salt|sugar)$/, 'rim'],
  [/\b(coffee|espresso) beans?\b/, 'coffee_beans'],
  [/\bpineapples?\b/, 'pineapple'],
  [/\b(cream|whipped)\b/, 'cream'],
  [/\b(grated|ground|dust(ed|ing)?|powder(ed)?|shaved|sprinkled?|nutmeg|cocoa|cinnamon(?! sticks?))\b(?!.*\b(orange|lemon|lime)\b)/, 'spice'],
  [/\bcinnamon\b/, 'cinnamon'],
  [/\bcherr(y|ies)\b(?! tomato)/, 'cherry'],
  // Not strawberries, which look nothing like the picture
  [/\b(black|blue|rasp|mul|boysen|cran)?berr(y|ies)\b/, 'berry'],
  [/\bolives?\b(?! oil)/, 'olive'],
  [/\b(mint|basil|sage|thyme|rosemary|lavender|shiso|dill|cilantro|herbs?|sprigs?|leaf|leaves)\b/, 'herb'],
];

/** The garnish a text names first, of those there is a picture of. */
export function readGarnish(text: string): GarnishType | null {
  const all = fold(text);
  for (const part of all.split(/[,;+&/().]|\b(?:and|or|with|plus)\b/).map(p => p.trim())) {
    if (/^(no|none|without)\b/.test(part)) continue;
    const rule = RULES.find(([pattern]) => pattern.test(part));
    if (rule) return rule[1];
    const fruit = part.match(/\b(orange|lemon|lime)s?\b/)?.[1];
    // "Orange or lemon twist": the first is a twist too.
    const peel = PEEL.test(part) || (!CUT.test(part) && PEEL.test(all) && !CUT.test(all));
    if (fruit === 'lime') return 'lime_wheel';   // there is no lime peel
    if (fruit) return `${fruit as 'orange' | 'lemon'}_${peel ? 'peel' : 'wheel'}`;
    if (/^(an? )?twist$/.test(part)) return 'lemon_peel';
  }
  return null;
}

/** The parts of a drink its garnish is drawn from. */
export interface Garnished {
  garnish?: string | null;
  garnish_art?: GarnishType | '';
}

/** What a drink's garnish is drawn as: the picture chosen on its recipe, or the automatic one. */
export const drinkGarnish = ({ garnish, garnish_art }: Garnished): GarnishType =>
  garnish_art || readGarnish(garnish ?? '') || 'none';
