import type { DrinkColor, GlassType } from '../../types/cocktails';
import { drinkColor, drinkVar } from '../../utils/drinkColors';
import { drinkGlass, type Pourable } from '../../utils/drinkGlass';
import GlassIcon from './GlassIcon';

/** A drink in its glass: whatever was chosen on its recipe, or the automatic glass and color. */
export default function DrinkGlass({ recipe, size, tooltip = false }: {
  recipe: Pourable & { glass?: GlassType | '' | null; color?: DrinkColor | '' };
  size: number;
  tooltip?: boolean;
}) {
  return <GlassIcon glass={drinkGlass(recipe)} size={size} tooltip={tooltip} liquid={drinkVar(drinkColor(recipe))} />;
}
