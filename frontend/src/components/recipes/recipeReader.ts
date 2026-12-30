import type { GlassType } from '../../types/cocktails';
import { readGlass } from '../../utils/drinkGlass';
import { prepNote, readLine, type ReadLine, splitPrep } from './lineReader';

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

/** Section headings recipes often have, which aren't part of the recipe itself. */
const HEADINGS = /^(ingredients?|method|directions|instructions|preparation|steps?|recipe|how to make( it)?|you will need|equipment)\s*:?$/i;
const URL_RE = /^https?:\/\/\S+$/i;
const GARNISH_RE = /^garnish(?:ed)?(?:\s+with)?\s*[:\-–]?\s*(.*)$/i;
/** The garnish said the other way round: "Grated nutmeg for garnish", "Lime wheel garnish". */
const FOR_GARNISH_RE = /^(.{2,60}?),?\s+(?:(?:for|as|to)\s+(?:a\s+)?)?garnish\.?$/i;
/** "Source: https://…" */
const SOURCE_RE = /^(?:source|link|video|recipe|from)\s*:\s*(https?:\/\/\S+)$/i;
/** A link to a shop, on its own or after a few words: "My jigger: https://amzn.to/…". */
const SHOP_LINK_RE = /^(?:[^.!?]{1,60}?[:–—-]?\s*)?https?:\/\/(?:[\w-]+\.)*(?:amzn\.\w+|a\.co|amazon\.[\w.]+|etsy\.\w+|ebay\.[\w.]+|geni\.us|shopify\.com)(?:\/\S*)?(?:\s*\([^)]*\))?$/i;
/** Glasses, tools or bottles to buy, whatever the shop: "Featured glassware: https://…", or "TBA". */
const GEAR_LINK_RE = /^[^:.]{0,40}\b(?:glass(?:es|ware)?|tools?|equipment|gear|barware|jigger|shaker|tins?|strainer|spoon|peeler|muddler|carafe|picks|mat|merch|bottles)\b[^:.]{0,20}[:–—-]\s*(?:https?:\/\/\S+(?:\s*\([^)]*\))?|TB[AD])$/i;
const isShopping = (line: string) => SHOP_LINK_RE.test(line) || GEAR_LINK_RE.test(line);
const RULE_RE = /^[-=_*]{3,}$/;
/** A video's time stamp, at either end of a line: "0:46 The history", "THE STINGER RECIPE 0:56". */
const TIME_RE = String.raw`\d{1,2}(?::\d{2}){1,2}`;
const STARTS_WITH_TIME_RE = new RegExp(`^${TIME_RE}\\b`);
const ENDS_WITH_TIME_RE = new RegExp(`\\s*\\(?${TIME_RE}\\)?$`);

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
  const clean = name.replace(ENDS_WITH_TIME_RE, '').replace(/\s*\([^)]*\)$/, '').replace(/\s*:$/, '')
    .replace(/\s+recipe$/i, '').trim();
  if (clean !== clean.toUpperCase()) return clean;
  return clean.toLowerCase()
    .replace(/(^['’]?|[\s\-(]['’]?)(\p{L})/gu, (_, before, letter) => before + letter.toUpperCase());   // "The Elk's Own"
}

/**
 * Whether a line (list marker already removed) is an ingredient: an amount or a unit, then a name. A unit word with no
 * number in front only counts before a short name ("rinse absinthe", "dash of salt"), so
 * "Rinse a chilled glass with absinthe and discard" stays in the method.
 */
function isIngredient(line: string, r: ReadLine): boolean {
  if (!r.rest || !/\p{L}/u.test(r.rest)) return false;
  // A link to a bar spoon, a time stamp, the 20th Century: not ingredients.
  if (/https?:\/\//i.test(line) || STARTS_WITH_TIME_RE.test(line) || /^\d+(?:st|nd|rd|th)\b/i.test(line)) return false;
  if (r.amount !== null && /^(?:[.,]?\d|[¼½¾⅓⅔⅛⅜⅝⅞])/.test(line)) return true;
  return r.unit !== null && r.rest.split(/\s+/).length <= 3;
}

/** Could this line be a recipe's name? Short, and not a sentence. */
const couldBeName = (line: string) =>
  line.length <= 60 && line.split(/\s+/).length <= 8 && !/[.!?]$/.test(line) && !URL_RE.test(line) && !line.includes(':');

/** A pasted line without its markup: headings, bold, bullets and list numbers. Blank for a rule. */
function tidyLine(raw: string): string {
  const line = raw.replace(/\u00a0/g, ' ').trim().replace(/^[-=~]+\s*(\p{L}.*?)\s*[-=~]+$/u, '$1');   // "-Recipe-"
  if (RULE_RE.test(line)) return '';
  const bare = line.replace(/^#+\s*/, '').replace(/\*\*|__/g, '').replace(/^\s*(?:[-*•·]|\d+[.)])\s+/, '').trim();
  return amountFirst(bare);
}

/** "Rye whiskey: 1.5 oz" is the same line as "1.5 oz Rye whiskey". */
function amountFirst(line: string): string {
  const m = line.match(/^(.*\p{L}.*?)\s*[:–—-]\s*~?\s*([\d.,¼½¾⅓⅔⅛⅜⅝⅞].*)$/u);
  if (!m) return line;
  const measure = readLine(m[2]);
  return measure.unit !== null && !measure.rest ? `${m[2]} ${m[1]}` : line;
}

const isHeading = (raw: string) => /^#+\s/.test(raw.trim());

export function readRecipe(text: string): ReadRecipe {
  return readTidied(text.split(/\r?\n/).map(tidyLine).filter(Boolean));
}

/** Reads one recipe's lines. `title` is its name, when finding it already took it off the lines. */
function readTidied(lines: string[], title?: string): ReadRecipe {
  let name = title ?? '';
  let garnish = '';
  let sourceUrl = '';
  const ingredients: ReadIngredient[] = [];
  const before: string[] = [];   // lines above the first ingredient, other than the name
  const after: string[] = [];    // the method and anything else
  const preps: string[] = [];    // what ingredient lines say about preparing them

  for (const line of lines) {
    if (HEADINGS.test(line) || isShopping(line)) continue;
    const url = URL_RE.test(line) ? line : line.match(SOURCE_RE)?.[1];
    if (url) { sourceUrl ||= url; continue; }

    const garnishLine = line.match(GARNISH_RE) ?? (METHOD_RE.test(line) ? null : line.match(FOR_GARNISH_RE));
    if (garnishLine) {
      const said = garnishLine[1].replace(/\.$/, '').trim();
      // "Garnish: none, or a tiny paper plane": no garnish to record, but keep the words.
      if (/^none\b/i.test(said) || !said || garnish) after.push(line);
      else garnish = said.charAt(0).toUpperCase() + said.slice(1);
      continue;
    }

    const read = readLine(line);
    // A line of only words isn't an ingredient, even if it starts with "a" or "one".
    if (isIngredient(line, read)) {
      const note = prepNote(line);
      if (note && !preps.includes(note)) preps.push(note);
      ingredients.push({ ...read, line: splitPrep(line).line });
      continue;
    }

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
    notes: [...preps, ...after, ...before].join('\n'),
    sourceUrl,
  };
}

/** A line of the method, which can be as short as a name: "Shake with ice", "Stir until cold". */
const METHOD_RE = /^(?:(?:dry )?shake|stir|strain|double strain|serve|build|combine|pour|muddle|add|fill|top|float|express|rinse|mix|blend|garnish)\b(?:.*\b(?:with|in|into|over|and|all|until|the|to|up|well|on)\b.*|)$/i;
/** Short lines above ingredients that aren't a drink's name. */
const NOT_A_TITLE_RE = /^(?:for (?:the|a)\b|optional|to (?:serve|finish|garnish|top)\b|garnish|notes?$|variations?$|(?:the )?tools\b|time ?stamps|recipes?$|(?:here['’]?s )?the (?:specs?|recipe)$|specs?$)/i;

/** Could this line be the name of one recipe among several? */
function isTitle(line: string): boolean {
  const name = line.replace(ENDS_WITH_TIME_RE, '').replace(/\s*:$/, '').trim();
  return /\p{L}/u.test(name) && couldBeName(name)
    && !HEADINGS.test(name) && !NOT_A_TITLE_RE.test(name) && !METHOD_RE.test(name)
    && !GARNISH_RE.test(name) && !FOR_GARNISH_RE.test(name) && !STARTS_WITH_TIME_RE.test(name);
}

/**
 * Reads a paste that may hold several recipes: a page of notes, or a video's description with
 * five drinks in it. A drink starts at the name above its ingredients. What's above the first
 * one, and what follows a drink's recipe with links in it (tools, sponsors), belongs to none.
 */
export function readRecipes(text: string): ReadRecipe[] {
  const found = findRecipes(text);
  return found.length > 1 ? found : [readRecipe(text)];
}

/**
 * The recipes in a longer text, none if there isn't one. In a video's description (`inVideo`)
 * the video is every recipe's source, so any link after a recipe ends it, and a line with a link
 * under it ("Follow me on Twitter!") isn't a drink's name.
 */
export function findRecipes(text: string, inVideo = false): ReadRecipe[] {
  const raw = text.split(/\r?\n/);
  const lines = raw.map(tidyLine);
  const reads = lines.map(line => (line ? readLine(line) : null));
  const ingredient = lines.map((line, i) => reads[i] !== null && isIngredient(line, reads[i]) && !FOR_GARNISH_RE.test(line));
  // "3 Dots and a Dash" at the top of a block, with measured lines right under it, is a name.
  lines.forEach((line, i) => {
    if (ingredient[i] && reads[i]!.unit === null && !lines[i - 1] && ingredient[i + 1] && reads[i + 1]!.unit !== null && couldBeName(line)) {
      let above = i - 1;
      while (above >= 0 && !lines[above]) above--;
      const named = above >= 0 && !ingredient[above] && (isTitle(lines[above]) || HEADINGS.test(lines[above]));
      if (!named) ingredient[i] = false;
    }
  });

  /** Where the drink whose first ingredient is at `to` is named, among the lines since `from`. */
  const titleBetween = (from: number, to: number): number | null => {
    // Nearest the ingredients first
    const above = Array.from({ length: to - from }, (_, k) => to - 1 - k)
      .filter(k => lines[k] && !HEADINGS.test(lines[k]) && !(inVideo && URL_RE.test(lines[k + 1] ?? '')));
    const heading = above.find(k => isHeading(raw[k]) && isTitle(lines[k]));
    if (heading !== undefined) return heading;
    if (above.length && isTitle(lines[above[0]])) return above[0];
    // A name with a line or two about the drink under it.
    return above.find(k => !lines[k - 1] && isTitle(lines[k])) ?? null;
  };

  // Most lists leave a blank line above each name, and many write the names in capitals.
  const isCapitals = (line: string) => line === line.toUpperCase();
  const names = lines.filter((line, i) => line && !lines[i - 1] && ingredient[i + 1] && isTitle(line));
  const inCapitals = names.length > 1 && names.every(isCapitals);
  /** An ingredient we couldn't read ("Plenty of mint") rather than a name: right in the middle of the
   *  lines, and either too soon for another drink or not written like the other names. */
  const isStray = (title: number, ingredientsSoFar: number) =>
    title > 0 && ingredient[title - 1] && !isHeading(raw[title])
    && (ingredientsSoFar < 2 || (inCapitals && !isCapitals(lines[title])));

  const drinks: { title: number | null; start: number }[] = [];
  let previous = -1;
  lines.forEach((_, i) => {
    if (!ingredient[i]) return;
    const found = i === previous + 1 && previous >= 0 ? null : titleBetween(previous + 1, i);
    const soFar = drinks.length ? ingredient.slice(drinks.at(-1)!.start, i).filter(Boolean).length : 0;
    const title = found !== null && isStray(found, soFar) ? null : found;
    if (title !== null || previous < 0) drinks.push({ title, start: title ?? i });
    previous = i;
  });

  const blocks = drinks.map(({ title, start }, n) => {
    const end = drinks[n + 1]?.start ?? lines.length;
    const lastIngredient = ingredient.lastIndexOf(true, end - 1);
    let stop = end;
    for (let k = lastIngredient + 1; k < end; k++) {
      const link = inVideo ? /https?:\/\//i.test(lines[k]) : /\S.*https?:\/\//i.test(lines[k]) && !SOURCE_RE.test(lines[k]);
      if (link) {
        const blank = lines.lastIndexOf('', k);
        if (blank > lastIngredient) { stop = blank; break; }
      }
    }
    const own = lines.slice(title === null ? start : title + 1, stop).filter(Boolean);
    return readTidied(own, title === null ? '' : tidyName(lines[title]));
  });
  return blocks.filter(b => b.ingredients.length > 1);
}

/** Whether the paste looked like a recipe at all: at least one ingredient line. */
export const foundRecipe = (r: ReadRecipe) => r.ingredients.length > 0;
