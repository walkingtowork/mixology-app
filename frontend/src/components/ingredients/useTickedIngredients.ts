import { useEffect, useState } from 'react';
import type { Ingredient, StockLevel } from '../../types/cocktails';
import { ingredientsLabel, stockLabel } from './ingredients';
import type { IngredientChange } from './ingredientsContext';
import type { IngredientsData } from './useIngredientsData';

interface Options {
  data: IngredientsData | null;
  /** What the filters let through. */
  shown: Ingredient[];
  save: (id: number, change: IngredientChange) => Promise<string | null>;
  setOnBuyList: (id: number, on: boolean) => Promise<string | null>;
}

/** How long "Moved 2 ingredients to Gin." stays up. */
export const STATUS_MS = 6000;

export type TickedIngredients = ReturnType<typeof useTickedIngredients>;

/**
 * Ticking ingredients and changing them together, shared by the table and the shelves. Ticks
 * apply to what's shown: a filter that hides a ticked ingredient unticks it.
 */
export function useTickedIngredients({ data, shown, save, setOnBuyList }: Options) {
  const [ticked, setTicked] = useState<ReadonlySet<number>>(() => new Set());
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const visible = new Set(shown.map(i => i.id));
  if ([...ticked].some(id => !visible.has(id))) setTicked(new Set([...ticked].filter(id => visible.has(id))));
  const selected = shown.filter(i => ticked.has(i.id));

  useEffect(() => {
    if (!status) return;
    const timer = setTimeout(() => setStatus(null), STATUS_MS);
    return () => clearTimeout(timer);
  }, [status]);

  const tick = (id: number, on: boolean) => {
    const next = new Set(ticked);
    if (on) next.add(id); else next.delete(id);
    setTicked(next);
  };

  const tickOnly = (ingredients: Ingredient[]) => setTicked(new Set(ingredients.map(i => i.id)));

  /** Change one ingredient, ticked or not. */
  const change = async (i: Ingredient, to: IngredientChange) => {
    setStatus(null);
    setProblem(await save(i.id, to));
  };

  const toggleBuy = async (i: Ingredient) => {
    setStatus(null);
    setProblem(await setOnBuyList(i.id, !data?.buyList.has(i.id)));
  };

  /** Run one change over everything ticked, then say how it went. Those that failed stay ticked. */
  const changeTicked = async (run: (i: Ingredient) => Promise<string | null>, done: (n: number) => string) => {
    if (busy) return;
    const targets = selected;
    setBusy(true);
    setStatus(null);
    setProblem(null);
    const results = await Promise.all(targets.map(run));
    setBusy(false);
    const failed = targets.filter((_, k) => results[k]);
    if (failed.length === 0) {
      setStatus(done(targets.length));
      setTicked(new Set());
    } else {
      setProblem(`Couldn't change ${failed.map(i => i.name).join(', ')}: ${results.find(Boolean)}`);
      tickOnly(failed);
    }
  };

  /** Null takes them out of their categories. */
  const moveTicked = (categoryId: number | null) => {
    const name = data?.categories.find(c => c.id === categoryId)?.name;
    return changeTicked(
      i => save(i.id, { category_id: categoryId }),
      n => (name ? `Moved ${ingredientsLabel(n)} to ${name}.` : `Took ${ingredientsLabel(n)} out of their categories.`),
    );
  };

  const setTickedStock = (level: StockLevel) =>
    changeTicked(i => save(i.id, { stock_level: level }), n => `Set ${ingredientsLabel(n)} to ${stockLabel(level)}.`);

  const buyTicked = () => changeTicked(
    async i => (data?.buyList.has(i.id) ? null : setOnBuyList(i.id, true)),
    n => `Added ${ingredientsLabel(n)} to the buy list.`,
  );

  return {
    ticked, selected, tick, tickOnly, change, toggleBuy, moveTicked, setTickedStock, buyTicked,
    busy, status, problem, dismissProblem: () => setProblem(null),
  };
}
