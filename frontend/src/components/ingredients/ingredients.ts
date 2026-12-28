import type { Ingredient, IngredientCategory, StockLevel } from '../../types/cocktails';
import { byName, matchesWords } from '../../utils/letters';

/*
 * The Ingredients page's views, search, filters and sorting. Pure functions, so the views
 * stay about layout and the rules are tested on their own (ingredients.test.ts).
 *
 * Everything lives in the URL query (?view=table&q=gin&cat=3&low=1&buy=1&sort=-stock), so
 * Back, a reload or a shared link returns to the same list, in the same view, and an
 * ingredient opened from it carries the query to come back with.
 */

/** The same ingredients shown three ways. */
export type IngredientView = 'list' | 'table' | 'shelves';

export const VIEWS: { value: IngredientView; label: string }[] = [
  { value: 'list', label: 'List' },
  { value: 'table', label: 'Table' },
  { value: 'shelves', label: 'Shelves' },
];

/** A phone has no room for the table. */
export const PHONE_VIEWS = VIEWS.filter(v => v.value !== 'table');

/** Where each view remembers its scroll position for the visit. */
export const SCROLL_KEYS: Record<IngredientView, string> = {
  list: 'ingredients:list-scroll',
  table: 'ingredients:table-scroll',
  shelves: 'ingredients:shelves-scroll',
};

export const STOCK_LEVELS: { value: StockLevel; label: string }[] = [
  { value: 0, label: 'Out' },
  { value: 25, label: 'Low' },
  { value: 50, label: 'Half' },
  { value: 75, label: 'Most' },
  { value: 100, label: 'Full' },
];

export const stockLabel = (level: StockLevel) => STOCK_LEVELS.find(s => s.value === level)?.label ?? `${level}%`;

/** Low or out: what "Running low" shows and what's worth buying. */
export const isRunningLow = (i: Ingredient) => i.stock_level <= 25;

/** A category id, 'none' for ingredients without one, or null for every category. */
export type CategoryFilter = number | 'none' | null;

export type SortKey = 'name' | 'category' | 'stock' | 'used';

export interface IngredientFilters {
  q: string;
  view: IngredientView;
  category: CategoryFilter;
  /** Only ingredients running low or out. */
  low: boolean;
  /** Only ingredients on the buy list. */
  buy: boolean;
  /** The table's sort. The list and each shelf are always A–Z. */
  sort: SortKey;
  desc: boolean;
}

const SORT_KEYS: SortKey[] = ['name', 'category', 'stock', 'used'];

export function readFilters(params: URLSearchParams): IngredientFilters {
  const cat = params.get('cat');
  const id = Number(cat);
  const sort = params.get('sort') ?? '';
  const desc = sort.startsWith('-');
  const key = (desc ? sort.slice(1) : sort) as SortKey;
  return {
    q: params.get('q') ?? '',
    view: VIEWS.find(v => v.value === params.get('view'))?.value ?? 'list',
    category: cat === 'none' ? 'none' : Number.isInteger(id) && id > 0 ? id : null,
    low: params.get('low') === '1',
    buy: params.get('buy') === '1',
    sort: SORT_KEYS.includes(key) ? key : 'name',
    desc: SORT_KEYS.includes(key) && desc,
  };
}

/** The query string, leaving defaults out so the plain page is just /ingredients. */
export function writeFilters(f: IngredientFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (f.view !== 'list') params.set('view', f.view);
  if (f.q) params.set('q', f.q);
  if (f.category) params.set('cat', String(f.category));
  if (f.low) params.set('low', '1');
  if (f.buy) params.set('buy', '1');
  if (f.sort !== 'name' || f.desc) params.set('sort', `${f.desc ? '-' : ''}${f.sort}`);
  return params;
}

export const isFiltered = (f: IngredientFilters) => Boolean(f.q || f.category || f.low || f.buy);

/** What "Clear filters" leaves: the view and the sort are how you like the page, not filters. */
export const NO_FILTERS = { q: '', category: null, low: false, buy: false } satisfies Partial<IngredientFilters>;

/** Search covers the name and the category, so "liqueur" finds everything on a liqueur shelf. */
const matchesSearch = (i: Ingredient, q: string) => matchesWords(`${i.name} ${i.category?.name ?? ''}`, q);

function compare(a: Ingredient, b: Ingredient, key: SortKey): number {
  switch (key) {
    case 'category':
      // Ingredients without a category go last, where they're easy to find and sort out.
      if (!a.category !== !b.category) return a.category ? -1 : 1;
      return (a.category && b.category ? byName(a.category, b.category) : 0) || byName(a, b);
    case 'stock':
      return a.stock_level - b.stock_level || byName(a, b);
    case 'used':
      return (a.recipe_count ?? 0) - (b.recipe_count ?? 0) || byName(a, b);
    default:
      return byName(a, b);
  }
}

/**
 * The ingredients the filters let through, sorted. `onBuyList` says which are on the buy
 * list, which lives apart from the ingredients.
 */
export function applyFilters(
  ingredients: Ingredient[],
  f: IngredientFilters,
  onBuyList: (id: number) => boolean,
  sort: { key: SortKey; desc: boolean } = { key: 'name', desc: false },
): Ingredient[] {
  const shown = ingredients.filter(i =>
    matchesSearch(i, f.q)
    && (f.category === null || (f.category === 'none' ? !i.category : i.category?.id === f.category))
    && (!f.low || isRunningLow(i))
    && (!f.buy || onBuyList(i.id)));
  const sign = sort.desc ? -1 : 1;
  return shown.sort((a, b) => sign * compare(a, b, sort.key));
}

/** The figures on the quick filters: always out of the whole bar, not what's shown. */
export function counts(ingredients: Ingredient[], onBuyList: (id: number) => boolean) {
  return {
    low: ingredients.filter(isRunningLow).length,
    buy: ingredients.filter(i => onBuyList(i.id)).length,
    uncategorized: ingredients.filter(i => !i.category).length,
  };
}

/** How many ingredients sit in each category, by category id. */
export function countByCategory(ingredients: Ingredient[]): Map<number, number> {
  const byId = new Map<number, number>();
  for (const i of ingredients) {
    if (i.category) byId.set(i.category.id, (byId.get(i.category.id) ?? 0) + 1);
  }
  return byId;
}

/** Categories by name, as a picker lists them. */
export const sortedCategories = (categories: IngredientCategory[]) => [...categories].sort(byName);

/** One category's ingredients. A null category is the ones that have none. */
export interface Shelf {
  category: IngredientCategory | null;
  items: Ingredient[];
}

/**
 * Ingredients on their categories' shelves, keeping the order they're given in. Those without
 * a category come first, where they're waiting to be put away, then the shelves by name.
 * `withEmpty` keeps the shelves that have nothing on them.
 */
export function groupByShelf(ingredients: Ingredient[], categories: IngredientCategory[], withEmpty: boolean): Shelf[] {
  const loose = ingredients.filter(i => !i.category);
  const shelves = sortedCategories(categories)
    .map(category => ({ category, items: ingredients.filter(i => i.category?.id === category.id) }))
    .filter(shelf => withEmpty || shelf.items.length > 0);
  return loose.length > 0 ? [{ category: null, items: loose }, ...shelves] : shelves;
}

/** "1 ingredient", "3 ingredients". */
export const ingredientsLabel = (n: number) => `${n} ${n === 1 ? 'ingredient' : 'ingredients'}`;

/** "1 recipe", "3 recipes". */
export const recipesLabel = (n: number) => `${n} ${n === 1 ? 'recipe' : 'recipes'}`;

/** A Select's value for a category: its id as text, or '' for none. */
export const categoryValue = (id: number | null | undefined) => (id ? String(id) : '');
