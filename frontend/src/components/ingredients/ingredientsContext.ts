import { useOutletContext } from 'react-router-dom';
import type { To } from 'react-router-dom';
import type { BuyListItem, Ingredient, IngredientCategory, StockLevel } from '../../types/cocktails';

/** The fields of an ingredient the page can change in place. */
export interface IngredientChange {
  name?: string;
  category_id?: number | null;
  stock_level?: StockLevel;
}

/**
 * What a panel opened on the Ingredients page (an ingredient, "New ingredient", categories)
 * can see and ask of the page around it. The page owns the data, so a change made in a
 * panel shows in the list or table beside it straight away.
 */
export interface IngredientsContext {
  /** Null until the first load finishes. */
  ingredients: Ingredient[] | null;
  categories: IngredientCategory[];
  /** The buy list, by ingredient id. */
  buyList: Map<number, BuyListItem>;
  /** On a phone the list isn't beside the panel, so the panel shows its own way back. */
  phone: boolean;
  /** The query string the page was filtered with, to carry to other panels and back. */
  listSearch: string;
  /** Back to the list or table, as it was. */
  closeTo: To;
  /**
   * Change an ingredient. Shows the change at once and saves it; if the save fails, puts it
   * back and resolves to the reason. Resolves to null once saved.
   */
  save: (id: number, change: IngredientChange) => Promise<string | null>;
  /** Put an ingredient on the buy list (true) or take it off. Resolves to the reason it failed, or null. */
  setOnBuyList: (id: number, on: boolean) => Promise<string | null>;
  /** Put a newly created ingredient into the page's data. */
  onCreated: (ingredient: Ingredient) => void;
  /** Take a deleted ingredient out and close it. */
  onDeleted: (id: number) => void;
  /** Fetch everything again, quietly: after categories change, which touches many rows. */
  reload: () => Promise<void>;
}

export const useIngredientsPage = () => useOutletContext<IngredientsContext>();
