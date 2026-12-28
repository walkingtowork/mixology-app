/*
 * Text helpers shared by the long lists (recipes, ingredients): accent-free matching and
 * A–Z grouping. Pure, so they're tested on their own (letters.test.ts and the lists' tests).
 */

/** Lower case without accents, so "creme" finds "Crème de cacao". */
export const fold = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/** Every word of the search appears somewhere in the text. An empty search matches anything. */
export function matchesWords(text: string, q: string): boolean {
  const words = fold(q).split(/\s+/).filter(Boolean);
  const haystack = fold(text);
  return words.every(w => haystack.includes(w));
}

/** Sort by name the way a person reads a list: ignoring case and accents. */
export const byName = (a: { name: string }, b: { name: string }) =>
  a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });

/** The heading a name files under: its first letter, or # for a digit or symbol. */
export function letterOf(name: string): string {
  const first = fold(name.trim()).charAt(0).toUpperCase();
  return first >= 'A' && first <= 'Z' ? first : '#';
}

export interface LetterGroup<T> {
  letter: string;
  items: T[];
}

/** Items already sorted by name, cut into runs under each letter. */
export function groupByLetter<T extends { name: string }>(items: T[]): LetterGroup<T>[] {
  const groups: LetterGroup<T>[] = [];
  for (const item of items) {
    const letter = letterOf(item.name);
    const last = groups.at(-1);
    if (last?.letter === letter) last.items.push(item);
    else groups.push({ letter, items: [item] });
  }
  return groups;
}
