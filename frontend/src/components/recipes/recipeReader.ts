import type { GlassType } from '../../types/cocktails';
import { readLine, type ReadLine } from './lineReader';

/*
 * Reads a whole recipe pasted from a website, a message or notes (design/redesign-spec.md,
 * Paste to import): the name, the ingredient lines (read by lineReader), the garnish, the
 * glass and how it's mixed. Everything else is kept as notes, so nothing pasted is lost.
 * Pure functions, tested in recipeReader.test.ts.
 */

export interface ReadIngredient extends ReadLine {
  /** The line as pasted, for showing and for the editor when it can't be read fully. */
  line: string;
}

export interface ReadRecipe {
  name: string;
  ingredients: ReadIngredient[];
  garnish: string;
  glass: GlassType | null;
  /** The words the glass was read from ("chilled coupe"), to show why. */
  glassFrom: string | null;
  mixed: 'Shaken' | 'Stirred' | null;
  notes: string;
  sourceUrl: string;
}

/**
 * Words for each glass, most specific first. A Record, so a glass added to GLASSES without
 * words here fails the type check.
 */
const GLASS_WORDS: Record<GlassType, string[]> = {
  old_fashioned: ['old fashioned glass', 'old-fashioned glass', 'double old fashioned', 'lowball'],
  rocks: ['rocks glass', 'on the rocks', 'rocks'],
  coupe: ['coupe', 'coupette', 'nick and nora', 'nick & nora'],
  martini: ['martini glass', 'cocktail glass'],
  champagne_flute: ['champagne flute', 'flute'],
  collins: ['collins', 'highball'],
  shot: ['shot glass'],
  glencairn: ['glencairn'],
  hurricane: ['hurricane'],
  tiki_mug: ['tiki mug', 'tiki'],
};

/** Section headings recipes often have, which aren't part of the recipe itself. */
const HEADINGS = /^(ingredients?|method|directions|instructions|preparation|steps?|recipe|how to make( it)?|you will need|equipment)\s*:?$/i;
const URL_RE = /^https?:\/\/\S+$/i;
const GARNISH_RE = /^garnish(?:ed)?(?:\s+with)?\s*[:\-–]?\s*(.*)$/i;

/** How a rocks glass is often implied without being named; used only when no glass is named. */
const ROCKS_HINTS = ['over ice'];

/** The glass a recipe's text names first (or implies), and the words it was read from. */
export function readGlass(text: string): { glass: GlassType; from: string } | null {
  const named = firstGlass(text, Object.entries(GLASS_WORDS) as [GlassType, string[]][]);
  return named ?? firstGlass(text, [['rocks', ROCKS_HINTS]]);
}

function firstGlass(text: string, table: [GlassType, string[]][]): { glass: GlassType; from: string } | null {
  const lower = text.toLowerCase();
  let best: { glass: GlassType; from: string; at: number } | null = null;
  for (const [glass, words] of table) {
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

/** "Shaken" or "Stirred", whichever the method mentions first. */
export function readMixed(text: string): 'Shaken' | 'Stirred' | null {
  const shake = text.search(/\bshak(?:e|en|ing)\b/i);
  const stir = text.search(/\bstir(?:red|ring)?\b/i);
  if (shake < 0 && stir < 0) return null;
  if (stir < 0 || (shake >= 0 && shake < stir)) return 'Shaken';
  return 'Stirred';
}

/** "PAPER PLANE" reads as "Paper Plane"; anything already in mixed case is left alone. */
function tidyName(name: string): string {
  const clean = name.replace(/^#+\s*/, '').replace(/[*_]+/g, '').replace(/\s+recipe$/i, '').trim();
  if (clean !== clean.toUpperCase()) return clean;
  return clean.toLowerCase().replace(/(^|[\s\-'(])(\p{L})/gu, (_, before, letter) => before + letter.toUpperCase());
}

/**
 * Whether a line (list marker already removed) is an ingredient: an amount or a unit, then a name. A unit word with no
 * number in front only counts before a short name ("rinse absinthe", "dash of salt"), so
 * "Rinse a chilled glass with absinthe and discard" stays in the method.
 */
function isIngredient(line: string, r: ReadLine): boolean {
  if (!r.rest || !/\p{L}/u.test(r.rest)) return false;
  if (r.amount !== null && /^(?:[.,]?\d|[¼½¾⅓⅔⅛⅜⅝⅞])/.test(line)) return true;
  return r.unit !== null && r.rest.split(/\s+/).length <= 3;
}

/** Could this line be a recipe's name? Short, and not a sentence. */
const couldBeName = (line: string) =>
  line.length <= 60 && line.split(/\s+/).length <= 8 && !/[.!?]$/.test(line) && !URL_RE.test(line) && !line.includes(':');

export function readRecipe(text: string): ReadRecipe {
  const lines = text.split(/\r?\n/).map(l => l.replace(/\u00a0/g, ' ').trim()).filter(Boolean);

  let name = '';
  let garnish = '';
  let sourceUrl = '';
  const ingredients: ReadIngredient[] = [];
  const before: string[] = [];   // lines above the first ingredient, other than the name
  const after: string[] = [];    // the method and anything else

  for (const raw of lines) {
    const line = raw.replace(/^\s*(?:[-*•·]|\d+[.)])\s+/, '').trim();
    if (HEADINGS.test(line.replace(/^#+\s*/, ''))) continue;
    if (URL_RE.test(line)) { sourceUrl ||= line; continue; }

    const garnishLine = line.match(GARNISH_RE);
    if (garnishLine) {
      const said = garnishLine[1].replace(/\.$/, '').trim();
      // "Garnish: none, or a tiny paper plane": no garnish to record, but keep the words.
      if (/^none\b/i.test(said) || !said) after.push(line);
      else garnish ||= said.charAt(0).toUpperCase() + said.slice(1);
      continue;
    }

    const read = readLine(raw);
    // A line of only words isn't an ingredient, even if it starts with "a" or "one".
    if (isIngredient(line, read)) { ingredients.push({ ...read, line }); continue; }

    if (!name && !ingredients.length && couldBeName(line)) { name = tidyName(line); continue; }
    (ingredients.length ? after : before).push(line);
  }

  const method = after.join(' ');
  const glass = readGlass(method) ?? readGlass(before.join(' '));
  return {
    name,
    ingredients,
    garnish,
    glass: glass?.glass ?? null,
    glassFrom: glass?.from ?? null,
    mixed: readMixed(method),
    notes: [...after, ...before].join('\n'),
    sourceUrl,
  };
}

/** Whether the paste looked like a recipe at all: at least one ingredient line. */
export const foundRecipe = (r: ReadRecipe) => r.ingredients.length > 0;
