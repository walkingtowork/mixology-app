import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  addToBuyList, fetchBuyList, fetchCategories, fetchIngredients, removeBuyListItem, updateIngredient,
} from '../../services/cocktailsApi';
import type { BuyListItem, Ingredient, IngredientCategory } from '../../types/cocktails';
import type { IngredientChange } from './ingredientsContext';

export interface IngredientsData {
  ingredients: Ingredient[];
  categories: IngredientCategory[];
  /** The buy list, by ingredient id. */
  buyList: Map<number, BuyListItem>;
}

async function load(): Promise<IngredientsData> {
  const [ingredients, categories, buyList] = await Promise.all([fetchIngredients(), fetchCategories(), fetchBuyList()]);
  return { ingredients, categories, buyList: new Map(buyList.map(b => [b.ingredient.id, b])) };
}

const reason = (err: unknown, fallback: string) => (err instanceof Error ? err.message : fallback);

const replace = (list: Ingredient[], id: number, f: (i: Ingredient) => Ingredient) =>
  list.map(i => (i.id === id ? f(i) : i));

/** What a change looks like before the server answers. */
function applyChange(i: Ingredient, change: IngredientChange, categories: IngredientCategory[]): Ingredient {
  const next = { ...i };
  if (change.name !== undefined) next.name = change.name;
  if (change.stock_level !== undefined) next.stock_level = change.stock_level;
  if (change.color !== undefined) next.color = change.color;
  if (change.category_id !== undefined) {
    const c = categories.find(c => c.id === change.category_id);
    next.category = c ? { id: c.id, name: c.name, notes: c.notes } : null;
  }
  return next;
}

/**
 * The Ingredients page's data and every change to it, in one place, so the list, the table
 * and an open panel always agree.
 */
export function useIngredientsData() {
  const [data, setData] = useState<IngredientsData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const current = useRef(data);
  useLayoutEffect(() => { current.current = data; });
  // The newest save for each ingredient. An older save's answer, arriving late, is ignored,
  // so clicking Low then Full quickly can't end on Low.
  const latest = useRef(new Map<number, number>());

  useEffect(() => {
    let ignore = false;
    load()
      .then(d => { if (!ignore) setData(d); })
      .catch(err => { if (!ignore) setError(reason(err, 'Failed to load ingredients')); });
    return () => { ignore = true; };
  }, []);

  const reload = useCallback(async () => setData(await load()), []);

  /** After a failed first load. */
  const retry = useCallback(() => {
    setError(null);
    load().then(setData).catch(err => setError(reason(err, 'Failed to load ingredients')));
  }, []);

  const save = useCallback(async (id: number, change: IngredientChange) => {
    const before = current.current?.ingredients.find(i => i.id === id);
    if (!before) return 'That ingredient is no longer here.';
    const ticket = (latest.current.get(id) ?? 0) + 1;
    latest.current.set(id, ticket);
    setData(d => d && { ...d, ingredients: replace(d.ingredients, id, i => applyChange(i, change, d.categories)) });
    try {
      const saved = await updateIngredient(id, change);
      if (latest.current.get(id) === ticket) {
        setData(d => d && {
          ...d,
          ingredients: replace(d.ingredients, id, i => ({ ...saved, recipe_count: saved.recipe_count ?? i.recipe_count })),
        });
      }
      return null;
    } catch (err) {
      if (latest.current.get(id) === ticket) {
        setData(d => d && { ...d, ingredients: replace(d.ingredients, id, () => before) });
      }
      return reason(err, `Couldn't save ${before.name}`);
    }
  }, []);

  const setOnBuyList = useCallback(async (id: number, on: boolean) => {
    try {
      if (on) {
        const item = await addToBuyList(id);
        setData(d => d && { ...d, buyList: new Map(d.buyList).set(id, item) });
      } else {
        const item = current.current?.buyList.get(id);
        if (item) await removeBuyListItem(item.id);
        setData(d => {
          if (!d) return d;
          const buyList = new Map(d.buyList);
          buyList.delete(id);
          return { ...d, buyList };
        });
      }
      return null;
    } catch (err) {
      return reason(err, "Couldn't change the buy list");
    }
  }, []);

  const onCreated = useCallback((created: Ingredient) => {
    setData(d => d && { ...d, ingredients: [...d.ingredients, { ...created, recipe_count: created.recipe_count ?? 0 }] });
  }, []);

  const removeIngredient = useCallback((id: number) => {
    setData(d => {
      if (!d) return d;
      const buyList = new Map(d.buyList);
      buyList.delete(id);
      return { ...d, ingredients: d.ingredients.filter(i => i.id !== id), buyList };
    });
  }, []);

  return { data, error, reload, retry, save, setOnBuyList, onCreated, removeIngredient };
}
