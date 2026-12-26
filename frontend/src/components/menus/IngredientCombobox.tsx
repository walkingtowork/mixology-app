import { useMemo, useState } from 'react';
import type { Ingredient } from '../../types/cocktails';

interface Props {
  /** Every ingredient the user has, including ones already in the recipe. */
  ingredients: Ingredient[];
  /** Ingredients picked in the recipe's other rows. They are left out of the list. */
  usedElsewhere: ReadonlySet<number>;
  ingredientId: number;
  query: string;
  /** Accessible name for the text box, e.g. "Ingredient 2". */
  label: string;
  onChange: (id: number, name: string) => void;
  onAddNew: (name: string) => void;
}

/** Type-to-search ingredient picker for the recipe drawers on a menu. */
export default function IngredientCombobox({
  ingredients, usedElsewhere, ingredientId, query, label, onChange, onAddNew,
}: Props) {
  const [open, setOpen] = useState(false);

  const filtered = useMemo(() => {
    const available = ingredients.filter(i => !usedElsewhere.has(i.id));
    if (!query) return available.slice(0, 8);
    return available
      .filter(i => i.name.toLowerCase().includes(query.toLowerCase()))
      .slice(0, 8);
  }, [query, ingredients, usedElsewhere]);

  // Checked against every ingredient, hidden ones included: typing the name of one that is
  // already in another row must not offer to create a second ingredient with that name.
  const exactMatch = ingredients.find(i => i.name.toLowerCase() === query.trim().toLowerCase());
  const alreadyInRecipe = exactMatch && usedElsewhere.has(exactMatch.id) ? exactMatch : undefined;
  const canAdd = query.trim() !== '' && !exactMatch;

  return (
    <div className="ingredient-combobox">
      <input
        type="text"
        className="form-input"
        aria-label={label}
        value={query}
        placeholder="Ingredient…"
        autoComplete="off"
        onChange={e => { onChange(0, e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
      />
      {open && (filtered.length > 0 || canAdd || alreadyInRecipe) && (
        <ul className="ingredient-combobox-dropdown">
          {filtered.map(ing => (
            <li
              key={ing.id}
              className={`ingredient-combobox-option${ing.id === ingredientId ? ' selected' : ''}`}
              onMouseDown={() => { onChange(ing.id, ing.name); setOpen(false); }}
            >
              {ing.name}
            </li>
          ))}
          {alreadyInRecipe && (
            <li className="ingredient-combobox-note">{alreadyInRecipe.name} is already in this recipe</li>
          )}
          {canAdd && (
            <li
              className="ingredient-combobox-option ingredient-combobox-add"
              onMouseDown={() => { onAddNew(query.trim()); setOpen(false); }}
            >
              + Add "{query.trim()}"
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
