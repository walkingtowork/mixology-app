import type { Ingredient } from '../../types/cocktails';
import { fold } from '../../utils/letters';
import { addNote, bottleNote, newLine, resolveLines, type Line, type ResolvedLine } from './lineReader';
import { repeatedIngredient, repeatedMessage } from './recipeDraft';
import type { ReadRecipe } from './recipeReader';
import { readText, type Video } from './videoReader';

/*
 * The rules behind the cards of a paste with several drinks (ImportSeveral): which start
 * ticked, and what's wrong with one. Pure functions, tested in importCards.test.ts.
 */

export interface DrinkCard {
  key: string;
  /** As pasted: the glass and link are taken from here. */
  read: ReadRecipe;
  ticked: boolean;
  name: string;
  garnish: string;
  notes: string;
  /** The last one is blank, for adding an ingredient (IngredientLines). */
  lines: Line[];
  /** Lines whose problem shows while editing. */
  shown: Set<string>;
}

/** A drink's name for telling whether you have it: "The Rum Hot Toddy" is "Rum hot toddy". */
export const drinkName = (name: string) => fold(name.trim()).replace(/^the\s+/, '');

/**
 * A card for each drink, ticked unless it's already in the library or earlier in the same paste.
 * A video's drinks all start unticked: someone chose the video, not everything in it.
 */
export function startCards(paste: string, have: ReadonlySet<string>, bar: Ingredient[], video: Video | null = null): DrinkCard[] {
  const seen = new Set(have);
  return readText(paste, video).map((read, i) => {
    const name = drinkName(read.name);
    const ticked = !video && (!name || !seen.has(name));
    seen.add(name);
    const lines = read.ingredients.map(ing => newLine(ing.line));
    const bottles = resolveLines(lines, bar).map(r => (r.error ? '' : bottleNote(r.chosen, r.written)));
    return {
      key: `drink-${i}`, read, ticked, name: read.name, garnish: read.garnish, notes: addNote(bottles.filter(Boolean).join('\n'), read.notes),
      lines: [...lines.map((l, n) => ({ ...l, note: bottles[n] })), newLine()],
      shown: new Set<string>(),
    };
  });
}

export interface ReadCard {
  lines: (ResolvedLine & { text: string })[];
  /** The ingredients it would add to the bar. */
  newNames: string[];
  /** How many things need fixing before it can be saved. */
  toCheck: number;
  /** The first of them, as a sentence, or null. */
  problem: string | null;
  /** One that isn't about a single line, which would otherwise not show on the card. */
  note: string | null;
}

export function readCard(card: DrinkCard, bar: Ingredient[]): ReadCard {
  const lines = resolveLines(card.lines, bar)
    .map((r, i) => ({ ...r, text: card.lines[i].text }))
    .filter(r => r.text.trim());
  const wrong = lines.filter(r => r.error);
  const twice = repeatedIngredient(lines);
  const notes = [
    ...(card.name.trim() ? [] : ['Give it a name.']),
    ...(lines.length ? [] : ['Add at least one ingredient.']),
    ...(twice ? [repeatedMessage(twice)] : []),
  ];
  const problems = [...notes, ...wrong.map(r => `Fix “${r.text.trim()}”.`)];
  return {
    lines,
    newNames: lines.flatMap(r => (!r.error && r.chosen?.kind === 'new' ? [r.chosen.name] : [])),
    toCheck: problems.length,
    problem: problems[0] ?? null,
    note: notes[0] ?? null,
  };
}
