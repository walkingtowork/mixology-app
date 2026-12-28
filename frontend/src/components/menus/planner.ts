import type { Menu, MenuItem, Recipe } from '../../types/cocktails';
import { isLow, isOut } from '../recipes/library';

/* The menu planner's rules, apart from its layout (tested in planner.test.ts). */

/** On a phone the drinks are a tab of their own; on wider screens they are always in view. */
export type PlannerTab = 'drinks' | 'add' | 'look' | 'share';

const TAB_LABELS: Record<PlannerTab, string> = { drinks: 'Drinks', add: 'Add', look: 'Look', share: 'Share' };

export const plannerTabs = (phone: boolean): { id: PlannerTab; label: string }[] =>
  (phone ? ['drinks', 'add', 'look', 'share'] as const : ['add', 'look', 'share'] as const)
    .map(id => ({ id, label: TAB_LABELS[id] }));

const tabKey = (menuId: number) => `menus:${menuId}:tab`;

/** The tab this menu was last left on, in this browser. */
export function rememberedTab(menuId: number): PlannerTab | null {
  try {
    const saved = localStorage.getItem(tabKey(menuId));
    return saved && Object.hasOwn(TAB_LABELS, saved) ? saved as PlannerTab : null;
  } catch {
    return null;   // storage blocked: just start on the usual tab
  }
}

export function rememberTab(menuId: number, tab: PlannerTab | null) {
  try {
    if (tab) localStorage.setItem(tabKey(menuId), tab);
    else localStorage.removeItem(tabKey(menuId));
  } catch { /* storage blocked: the tab just isn't remembered */ }
}

/** Where to start: the remembered tab, or Add (a phone starts on the drinks, if there are any). */
export function startingTab(remembered: PlannerTab | null, phone: boolean, hasDrinks: boolean): PlannerTab {
  if (remembered && (phone || remembered !== 'drinks')) return remembered;
  return phone && hasDrinks ? 'drinks' : 'add';
}

/** Whether a drink can be made: what's out, else what's low, else ready. Null with no ingredients. */
export function drinkStock(recipe: Recipe): { kind: 'ready' | 'low' | 'out'; label: string } | null {
  if (!recipe.ingredients.length) return null;
  const say = (names: string[], word: string) => (names.length === 1 ? `${names[0]} ${word}` : `${names.length} ${word}`);
  const out = recipe.ingredients.filter(isOut).map(ri => ri.ingredient.name);
  if (out.length) return { kind: 'out', label: say(out, 'out') };
  const low = recipe.ingredients.filter(isLow).map(ri => ri.ingredient.name);
  if (low.length) return { kind: 'low', label: say(low, 'low') };
  return { kind: 'ready', label: 'Ready' };
}

/**
 * The menu's drinks after adding `recipeId`, given the server's answer. Only the new drink is
 * taken from it: with several adds on their way, an answer can be older than what's shown.
 */
export function withAdded(items: MenuItem[], answer: Menu, recipeId: number): MenuItem[] {
  if (items.some(i => i.recipe.id === recipeId)) return items;
  const added = answer.items.find(i => i.recipe.id === recipeId);
  return added ? [...items, added] : items;
}

export const shareUrl = (menu: Pick<Menu, 'share_token'>) => `${window.location.origin}/share/${menu.share_token}`;

export const drinkCount = (n: number) => `${n} drink${n === 1 ? '' : 's'}`;
