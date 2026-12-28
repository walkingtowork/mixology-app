import type { Recipe } from '../../types/cocktails';
import { drinkColor, drinkVar, tintStyle } from '../../utils/drinkColors';
import GlassIcon from '../ui/GlassIcon';

/** A drink's glass on a soft green tile, or its initial on a tile in the drink's color when no glass is set. */
export default function DrinkTile({ recipe, size = 36 }: { recipe: Pick<Recipe, 'name' | 'glass' | 'color' | 'ingredients'>; size?: number }) {
  const color = drinkColor(recipe);
  return (
    <span className="drink-tile" style={{ width: size + 10, height: size + 10, ...(recipe.glass ? null : tintStyle(color)) }} aria-hidden="true">
      {recipe.glass ? <GlassIcon glass={recipe.glass} size={size} tooltip={false} liquid={drinkVar(color)} /> : recipe.name.charAt(0).toUpperCase()}
    </span>
  );
}
