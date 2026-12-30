import type { GlassType } from '../types/cocktails';
import { OUNCES, type Measured } from './drinkColors';
import { fold } from './letters';

/*
 * Which glass a drink is drawn in. A glass the user chose always wins; otherwise it's the one the
 * method names, then the first of a short list of rules to match. Only a starting guess, so keep
 * the list short: a drink that comes out wrong has the picker. Pure, so it's tested on its own.
 */

/**
 * Words for each glass, most specific first. A Record, so a glass added to GLASSES without
 * words here fails the type check.
 */
const GLASS_WORDS: Record<GlassType, string[]> = {
  old_fashioned: ['old fashioned glass', 'old-fashioned glass', 'double old fashioned', 'lowball'],
  rocks: ['rocks glass', 'on the rocks', 'rocks'],
  coupe: ['coupe', 'coupette'],
  nick_nora: ['nick and nora', 'nick & nora', 'nick n nora', "nick 'n' nora"],
  martini: ['martini glass', 'cocktail glass'],
  champagne_flute: ['champagne flute', 'flute'],
  collins: ['collins', 'highball'],
  shot: ['shot glass'],
  glencairn: ['glencairn'],
  hurricane: ['hurricane'],
  tiki_mug: ['tiki mug', 'tiki'],
  irish_coffee: ['irish coffee glass', 'irish coffee mug', 'coffee mug', 'glass mug', 'toddy glass', 'toddy mug'],
};

/** The glass a text names first, and the words it was read from. */
export function readGlass(text: string): { glass: GlassType; from: string } | null {
  const lower = text.toLowerCase();
  let best: { glass: GlassType; from: string; at: number } | null = null;
  for (const [glass, words] of Object.entries(GLASS_WORDS) as [GlassType, string[]][]) {
    for (const word of words) {
      const re = new RegExp(String.raw`(?:\b(?:a|an|the)\s+)?(?:\b(?:chilled|frozen|cold|large|small|tall|double|fancy)\s+)?\b${word.replace(/[.*+?^${}()|[\]\\&]/g, '\\$&')}\b`, 'i');
      const m = lower.match(re);
      if (m && m.index !== undefined && (!best || m.index < best.at)) {
        best = { glass, from: text.slice(m.index, m.index + m[0].length).replace(/^(a|an|the)\s+/i, ''), at: m.index };
      }
    }
  }
  return best && { glass: best.glass, from: best.from };
}

/** The parts of a drink its glass is guessed from. */
export interface Pourable {
  name: string;
  /** The method. */
  notes?: string | null;
  ingredients: Measured[];
}

interface Facts {
  name: string;
  notes: string;
  /** Whether an ingredient's name or category matches. */
  has: (pattern: RegExp) => boolean;
  /** How many ounces of matching ingredients there are. */
  oz: (pattern: RegExp) => number;
}

/** All text is lower case without accents. The first match wins. */
const RULES: [GlassType, (drink: Facts) => boolean][] = [
  // Hot. Not hot honey or hot sauce, and not coffee or tea that meets ice.
  ['irish_coffee', ({ name, notes, oz }) =>
    /\bhot (?!honey|sauce|pepper|chil)|\btoddy\b|\birish coffee\b|\bmulled\b/.test(name)
    || /\bserved?( it)? hot\b|\btop(ped)?( up| off)? with (the )?hot\b/.test(notes)
    || oz(/^hot (water|coffee|tea|chocolate|cider|milk)|^mulled/) >= 2
    || (!/\b(iced?|shake|shaken)\b/.test(notes) && oz(/^(?!.*(cold|iced|liqueur|syrup|bitters)).*\b(coffee|tea)\b/) >= 3)],
  ['champagne_flute', ({ has }) => has(/prosecco|champagne|\bcava\b|cremant|sparkling (wine|rose)/)],
  // Long and topped up
  ['collins', ({ name, oz }) =>
    oz(/\bsoda\b|seltzer|(sparkling|mineral) water|\btonic\b|ginger (beer|ale)|\bcola\b|\bcoke\b|root beer|lemonade|\bcider\b|iced tea/) >= 1.5
    || oz(/(orange|tomato|cranberry) juice/) >= 3
    || /\b(fizz|collins|highball|mule|buck)\b/.test(name)],
  ['old_fashioned', ({ name }) => /old.fashioned/.test(name)],
  ['martini', ({ name }) => /martini/.test(name)],
  ['rocks', ({ notes }) => /\bover (a |an |fresh |crushed |some )?(large |big )?ice\b|\b(large|big) (ice )?(cube|block)/.test(notes)],
  ['hurricane', ({ has, oz }) => has(/coconut/) || oz(/pineapple juice/) >= 2],
  ['tiki_mug', ({ has }) => has(/orgeat|falernum/)],
  // Shaken, with citrus, egg or cream
  ['coupe', ({ has }) => has(/juice|egg|aquafaba|\bcream\b|espresso/)],
  // Stirred, with vermouth
  ['nick_nora', ({ has }) => has(/vermouth|umeshu|sherry/) && !has(/campari/)],
];

/** The glass a drink is taken to be in when none is chosen for it. */
export function autoGlass({ name, notes, ingredients }: Pourable): GlassType {
  const named = readGlass(notes ?? '');
  if (named) return named.glass;
  const poured = ingredients.map(({ ingredient, amount, unit }) => ({
    words: [fold(ingredient.name), fold(ingredient.category?.name ?? '')],
    oz: amount * OUNCES[unit],
  }));
  const matching = (pattern: RegExp) => poured.filter(p => p.words.some(w => pattern.test(w)));
  const facts: Facts = {
    name: fold(name),
    notes: fold(notes ?? ''),
    has: pattern => matching(pattern).length > 0,
    oz: pattern => matching(pattern).reduce((sum, p) => sum + p.oz, 0),
  };
  return RULES.find(([, matches]) => matches(facts))?.[0] ?? 'rocks';
}

/** A drink's glass: the one chosen on its recipe, or the automatic one. */
export const drinkGlass = (drink: Pourable & { glass?: GlassType | '' | null }): GlassType =>
  drink.glass || autoGlass(drink);
