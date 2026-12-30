import type { Recipe } from '../../types/cocktails';
import DrinkGlass from '../ui/DrinkGlass';

/** A drink's glass on a soft green tile. */
export default function DrinkTile({ recipe, size = 36 }: { recipe: Pick<Recipe, 'name' | 'notes' | 'garnish' | 'garnish_art' | 'glass' | 'color' | 'ingredients'>; size?: number }) {
  return (
    <span className="drink-tile" style={{ width: size + 10, height: size + 10 }} aria-hidden="true">
      <DrinkGlass recipe={recipe} size={size} />
    </span>
  );
}
