import type { Recipe } from '../../types/cocktails';
import GlassIcon from '../ui/GlassIcon';

/** A drink's glass on a soft green tile, or its initial when no glass is set. */
export default function DrinkTile({ recipe, size = 36 }: { recipe: Pick<Recipe, 'name' | 'glass'>; size?: number }) {
  return (
    <span className="drink-tile" style={{ width: size + 10, height: size + 10 }} aria-hidden="true">
      {recipe.glass ? <GlassIcon glass={recipe.glass} size={size} tooltip={false} /> : recipe.name.charAt(0).toUpperCase()}
    </span>
  );
}
