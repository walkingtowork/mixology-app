import { fold } from '../../utils/letters';
import { findRecipes, readRecipes, type ReadRecipe } from './recipeReader';

/*
 * Reads the recipes in a YouTube video's description (/recipes/import, Paste a link). The lines
 * are read as in any paste; what's different is that the video is the source, and its title
 * helps name a single drink. Pure functions, tested in videoReader.test.ts.
 */

/** The video a paste came from. No title when only its link is known. */
export interface Video {
  url: string;
  title: string;
}

/** Is this one link to a YouTube video, and nothing else? The backend decides which video. */
export const isVideoLink = (text: string) =>
  /^(?:https?:\/\/)?(?:(?:www\.|m\.|music\.)?youtube\.com\/(?:watch\?|shorts\/|live\/)|youtu\.be\/)\S+$/i.test(text.trim());

const HOW_TO_RE = /^how to (?:make|mix)\s+/i;
/** "The perfect", "an easy". A plain "The" is only dropped after "How to make": The Last Word keeps its own. */
const PRAISE_RE = /^(?:(?:an?|the|my)\s+)?(?:(?:perfect|best|ultimate|classic|easy|great|proper|real)(?:\s+|$))+/i;
const ARTICLE_RE = /^(?:an?|the|my)\s+/i;
const RECIPE_RE = /\s+(?:(?:cocktail|drink)\s+)?recipe$|\s+(?:cocktail|drink)$/i;
const ENDING_RE = /\s+(?:the right way|at home|like a pro|in \d+ \w+)$/i;
/** "6 Winter Cocktails", "How to Drink": a list or a channel, not a drink. */
const NOT_A_DRINK_RE = /\b(?:cocktails|drinks|recipes)$|^how to\b/i;

/** What's left of "Original Cocktail" or "A Winter Drink": what kind of drink, not which. */
const KIND_RE = /^(?:(?:an?|the|my|our|new|original|classic|modern|favou?rite|signature|winter|spring|summer|fall|autumn|holiday|christmas|party)(?:\s+|$))+$/i;

/** The drink a video's title names ("How to Make the Perfect Daiquiri | Derek's Drinks"), or null if it isn't clear. */
export function drinkInTitle(title: string): string | null {
  const parts = title
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, ' ')
    .replace(/#\S+|\([^)]*\)|\[[^\]]*\]/g, ' ')
    .split(/\s+[-–—]\s+|\s*[|•:]\s*/)
    .map(p => p.replace(/\s+/g, ' ').replace(/[!?.\s]+$/, '').trim());
  const nameIn = (part: string): string => {
    let name = part.replace(HOW_TO_RE, '').replace(ENDING_RE, '');
    if (NOT_A_DRINK_RE.test(name)) return '';
    name = name.replace(RECIPE_RE, '').replace(PRAISE_RE, '');
    if (HOW_TO_RE.test(part)) name = name.replace(ARTICLE_RE, '');
    return /\p{L}/u.test(name) && !KIND_RE.test(name) && name.split(' ').length <= 6 ? name.charAt(0).toUpperCase() + name.slice(1) : '';
  };
  // The clearest first: "How to make…", then "… recipe", then a title that starts with a few words
  const likely = [
    ...parts.filter(p => HOW_TO_RE.test(p)),
    ...parts.filter(p => RECIPE_RE.test(p)),
    ...parts.slice(0, KIND_RE.test(parts[0].replace(RECIPE_RE, '')) ? 2 : 1).filter(p => p.split(' ').length <= 4),
  ];
  return likely.map(nameIn).find(Boolean) ?? null;
}

const wordsOf = (text: string) => fold(text).replace(/['’]/g, '').split(/[^\p{L}\p{N}]+/u)
  .filter(w => w && !['the', 'a', 'an', 'cocktail', 'drink', 'recipe'].includes(w));

/** The description's own name for its one drink, unless the title is clear and says something else. */
function nameOne(written: string, title: string): string {
  const inTitle = new Set(wordsOf(title));
  const words = wordsOf(written);
  if (words.length && words.every(w => inTitle.has(w))) return written;
  return drinkInTitle(title) ?? written;
}

/** The recipes in a video's description. Empty when it has none, which is common. */
export function readVideo({ url, title }: Video, description: string): ReadRecipe[] {
  const found = findRecipes(description, true);
  return found.map(r => ({ ...r, name: found.length === 1 ? nameOne(r.name, title) : r.name, sourceUrl: url }));
}

/**
 * What's in the import page's text box: a plain paste, or a video's description. When that has no
 * recipe, the box may hold one copied from its comments, which is then read as any other paste.
 */
export function readText(text: string, video: Video | null): ReadRecipe[] {
  if (!video) return readRecipes(text);
  const found = readVideo(video, text);
  return found.length ? found : readRecipes(text).map(r => ({ ...r, sourceUrl: video.url }));
}
