import type { IngredientCategory, StockLevel } from '../../types/cocktails';
import Button from '../ui/Button';
import Select from '../ui/Select';
import { sortedCategories, STOCK_LEVELS } from './ingredients';
import type { TickedIngredients } from './useTickedIngredients';

interface Props {
  ticks: TickedIngredients;
  categories: IngredientCategory[];
  /** What changing the category is called: "Set category" in the table, "Move to shelf" on the shelves. */
  moveLabel: string;
}

/**
 * Held at the bottom of the window: what can be done with the ticked ingredients, while any
 * are, and how the last change went, which has to be seen from anywhere on a long page.
 */
export default function TickedBar({ ticks, categories, moveLabel }: Props) {
  const { selected, busy, status, problem } = ticks;
  return (
    <div className="ingredients-dock">
      <p role="status" className="ingredients-dock-note">{status}</p>
      {problem && (
        <div role="alert" className="ingredients-dock-note ingredients-dock-note--problem">
          {problem}
          <button type="button" aria-label="Dismiss" onClick={ticks.dismissProblem}>×</button>
        </div>
      )}
      {selected.length > 0 && (
        <div className="ingredients-bulk" role="group" aria-label="Change the ticked ingredients">
          <span className="ingredients-bulk-count">{selected.length} ticked</span>
          <Select
            size="sm"
            label={moveLabel}
            className="ingredients-bulk-select"
            placeholder={moveLabel}
            value=""
            options={[{ value: 'none', label: 'No category' }, ...sortedCategories(categories).map(c => ({ value: String(c.id), label: c.name }))]}
            onChange={v => ticks.moveTicked(v === 'none' ? null : Number(v))}
          />
          <Select
            size="sm"
            label="Set stock"
            className="ingredients-bulk-select"
            placeholder="Set stock"
            value=""
            options={STOCK_LEVELS.map(s => ({ value: String(s.value), label: s.label }))}
            onChange={v => ticks.setTickedStock(Number(v) as StockLevel)}
          />
          <Button size="sm" variant="secondary" disabled={busy} onClick={ticks.buyTicked}>Add to buy list</Button>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => ticks.tickOnly([])}>Untick all</Button>
        </div>
      )}
    </div>
  );
}
