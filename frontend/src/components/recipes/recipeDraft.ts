import { createIngredient, createRecipe, updateRecipe } from '../../services/cocktailsApi';
import type { DrinkColor, GarnishType, GlassType, Ingredient, Recipe, StockLevel, Unit } from '../../types/cocktails';
import type { Measured } from '../../utils/drinkColors';
import { fold } from '../../utils/letters';
import { optionName, type Line, type LineOption, type ResolvedLine } from './lineReader';

/*
 * Saving a recipe, shared by the editor and paste-to-import, and the draft that "Edit before
 * saving" hands from the import page to the editor.
 */

export interface RecipeFields {
  name: string;
  garnish: string;
  /** What it's drawn as. Blank: read from the garnish. */
  garnishArt: GarnishType | '';
  glass: GlassType | '';
  /** Blank: worked out from the ingredients. */
  color: DrinkColor | '';
  description: string;
  notes: string;
  sourceUrl: string;
}

/** What was pasted on the import page, kept while it's left and come back to (Edit before saving, then Back). */
export const IMPORT_TEXT_KEY = 'recipes:import-text';
/** The video it came from, if it did (JSON). Kept and cleared with the text. */
export const IMPORT_VIDEO_KEY = 'recipes:import-video';

export function clearImport() {
  sessionStorage.removeItem(IMPORT_TEXT_KEY);
  sessionStorage.removeItem(IMPORT_VIDEO_KEY);
}

export const EMPTY_FIELDS: RecipeFields = { name: '', garnish: '', garnishArt: '', glass: '', color: '', description: '', notes: '', sourceUrl: '' };

/** How to create an ingredient the recipe names that the bar doesn't have yet. */
export interface NewIngredientOptions {
  stock_level?: StockLevel;
  category_id?: number | null;
}

/**
 * A recipe read from a paste, opened in the editor to finish (navigation state `draft` on
 * /recipes/new). Lines are as the editor shows them; new ingredients keep the options chosen
 * on the import page, keyed by their folded name.
 */
export interface RecipeDraft {
  fields: RecipeFields;
  lines: Pick<Line, 'text' | 'pinnedId' | 'from' | 'note'>[];
  newIngredients: Record<string, NewIngredientOptions>;
}

/** The name of the first ingredient a recipe lists twice (an ingredient goes in once), or null. */
export function repeatedIngredient(lines: Pick<ResolvedLine, 'chosen'>[]): string | null {
  const names = lines.map(r => (r.chosen ? fold(optionName(r.chosen)) : ''));
  const repeat = names.find((n, i) => n && names.indexOf(n) !== i);
  return repeat ? optionName(lines[names.indexOf(repeat)].chosen!) : null;   // as first written
}

export const repeatedMessage = (name: string) => `${name} is listed twice. Combine it into one line.`;

/** The lines that say enough to color the drink, while the rest are still being typed. */
export const measured = (lines: Pick<ResolvedLine, 'chosen' | 'amount' | 'unit'>[]): Measured[] =>
  lines.flatMap(({ chosen, amount, unit }) => (chosen && amount !== null && unit !== null
    ? [{ ingredient: chosen.kind === 'ingredient' ? chosen.ingredient : { name: chosen.name }, amount, unit }]
    : []));

/** A line ready to save: read in full, with an ingredient (or a new one) chosen. */
export interface ReadyLine {
  chosen: LineOption;
  amount: number;
  unit: Unit;
}

/**
 * Creates the new ingredients the lines name, then the recipe (or saves the one with `recipeId`).
 * `onCreated` hears about each ingredient as soon as it exists, so the caller can remember it:
 * if the recipe then fails, saving again must not create the ingredient a second time.
 */
export async function saveRecipe(
  recipeId: number | null,
  fields: RecipeFields,
  lines: ReadyLine[],
  { newIngredient = () => ({}), onCreated }: {
    newIngredient?: (name: string) => NewIngredientOptions;
    onCreated?: (index: number, ingredient: Ingredient) => void;
  } = {},
): Promise<Recipe> {
  const rows: { ingredient: Ingredient; amount: number; unit: Unit }[] = [];
  for (const [i, line] of lines.entries()) {
    let ingredient: Ingredient;
    if (line.chosen.kind === 'new') {
      ingredient = await createIngredient(line.chosen.name, newIngredient(line.chosen.name));
      onCreated?.(i, ingredient);
    } else {
      ingredient = line.chosen.ingredient;
    }
    rows.push({ ingredient, amount: line.amount, unit: line.unit });
  }

  const recipe: Omit<Recipe, 'id'> = {
    name: fields.name.trim(),
    garnish: fields.garnish.trim() || null,
    garnish_art: fields.garnishArt,
    glass: fields.glass || null,
    color: fields.color,
    description: fields.description.trim() || null,
    notes: fields.notes.trim() || null,
    source_url: fields.sourceUrl.trim() || null,
    ingredients: rows.map(row => ({ id: 0, ...row })),
  };
  return recipeId ? updateRecipe(recipeId, recipe) : createRecipe(recipe);
}
