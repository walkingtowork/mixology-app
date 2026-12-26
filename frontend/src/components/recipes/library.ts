import type { LibraryRecipe, RecipeIngredient } from '../../types/cocktails';

/*
 * The recipe library's search, filters and grouping. Pure functions, so the list component
 * stays about layout, and the rules are tested on their own (library.test.ts).
 *
 * Filters live in the URL query (?q=gin&cat=3&can=1&menu=1&sort=newest), so Back, a reload
 * or a shared link returns to the same list, and the phone list can be unmounted while a
 * recipe is open without losing them.
 */

export type SortKey = 'name' | 'newest';

/** Where the list remembers its scroll position for the visit, until you come back to it. */
export const SCROLL_KEY = 'recipes:list-scroll';

export interface LibraryFilters {
  q: string;
  /** An ingredient category id: recipes using anything in it. */
  category: number | null;
  /** Only recipes whose every ingredient is in stock. */
  canMake: boolean;
  /** Only recipes on at least one menu. */
  onMenu: boolean;
  sort: SortKey;
}

export function readFilters(params: URLSearchParams): LibraryFilters {
  const category = Number(params.get('cat'));
  return {
    q: params.get('q') ?? '',
    category: Number.isInteger(category) && category > 0 ? category : null,
    canMake: params.get('can') === '1',
    onMenu: params.get('menu') === '1',
    sort: params.get('sort') === 'newest' ? 'newest' : 'name',
  };
}

/** The query string for some filters, leaving defaults out so a plain list is just /recipes. */
export function writeFilters(f: LibraryFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (f.q) params.set('q', f.q);
  if (f.category) params.set('cat', String(f.category));
  if (f.canMake) params.set('can', '1');
  if (f.onMenu) params.set('menu', '1');
  if (f.sort !== 'name') params.set('sort', f.sort);
  return params;
}

export const isFiltered = (f: LibraryFilters) => Boolean(f.q || f.category || f.canMake || f.onMenu);

/** Lower case without accents, so "creme" finds "Crème de cacao". */
export const fold = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

export const isOut = (ri: RecipeIngredient) => ri.ingredient.stock_level === 0;
export const isLow = (ri: RecipeIngredient) => ri.ingredient.stock_level > 0 && ri.ingredient.stock_level <= 25;

/** Every ingredient is in stock. A recipe with no ingredients yet can't be made. */
export const canMakeNow = (r: LibraryRecipe) => r.ingredients.length > 0 && !r.ingredients.some(isOut);

/** Search covers the name, the ingredients and the garnish. Every word has to match. */
export function matchesSearch(r: LibraryRecipe, q: string): boolean {
  const words = fold(q).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = fold([r.name, r.garnish ?? '', ...r.ingredients.map(ri => ri.ingredient.name)].join(' '));
  return words.every(w => haystack.includes(w));
}

export function applyFilters(recipes: LibraryRecipe[], f: LibraryFilters): LibraryRecipe[] {
  const shown = recipes.filter(r =>
    matchesSearch(r, f.q)
    && (!f.category || r.ingredients.some(ri => ri.ingredient.category?.id === f.category))
    && (!f.canMake || canMakeNow(r))
    && (!f.onMenu || r.menus.length > 0));
  return f.sort === 'newest'
    ? shown.sort((a, b) => b.id - a.id)
    : shown.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
}

/** The categories the recipes use, by name: the filter chips. */
export function usedCategories(recipes: LibraryRecipe[]): { id: number; name: string }[] {
  const byId = new Map<number, string>();
  for (const r of recipes) {
    for (const ri of r.ingredients) {
      const c = ri.ingredient.category;
      if (c) byId.set(c.id, c.name);
    }
  }
  return [...byId].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
}

/** The heading a recipe files under: its first letter, or # for a digit or symbol. */
export function letterOf(name: string): string {
  const first = fold(name.trim()).charAt(0).toUpperCase();
  return first >= 'A' && first <= 'Z' ? first : '#';
}

/** Recipes already sorted by name, cut into runs under each letter. */
export function groupByLetter(recipes: LibraryRecipe[]): { letter: string; recipes: LibraryRecipe[] }[] {
  const groups: { letter: string; recipes: LibraryRecipe[] }[] = [];
  for (const r of recipes) {
    const letter = letterOf(r.name);
    const last = groups.at(-1);
    if (last?.letter === letter) last.recipes.push(r);
    else groups.push({ letter, recipes: [r] });
  }
  return groups;
}

/** The ingredients, in a line: what a list row shows under the name. */
export const summary = (r: LibraryRecipe) => r.ingredients.map(ri => ri.ingredient.name).join(', ');

const FRACTIONS: [number, string][] = [
  [0.125, '⅛'], [0.25, '¼'], [1 / 3, '⅓'], [0.5, '½'], [2 / 3, '⅔'], [0.75, '¾'],
];

/** 0.75 → "¾", 1.5 → "1½", 0.33 → "⅓", 2 → "2". Anything else keeps up to two decimals. */
export function formatAmount(amount: number | string): string {
  const n = Number(amount);
  if (!Number.isFinite(n)) return String(amount);
  const whole = Math.floor(n);
  const part = n - whole;
  if (part < 0.01) return String(whole);
  const fraction = FRACTIONS.find(([value]) => Math.abs(part - value) < 0.02);
  if (fraction) return `${whole || ''}${fraction[1]}`;
  return String(Math.round(n * 100) / 100);
}
