import type { LibraryRecipe } from '../../types/cocktails';
import { byName } from '../../utils/letters';
import { canMakeNow, matchesSearch, summary } from '../recipes/library';
import Button from '../ui/Button';
import SearchBox from '../ui/SearchBox';
import DrinkTile from './DrinkTile';

export interface AddFilters { q: string; canMake: boolean }

interface Props {
  /** Null while loading. */
  recipes: LibraryRecipe[] | null;
  failed: boolean;
  onRetry: () => void;
  onMenu: Set<number>;
  adding: Set<number>;
  filters: AddFilters;
  onFilters: (f: AddFilters) => void;
  onAdd: (recipe: LibraryRecipe) => void;
  onNew: () => void;
}

/** Your recipes, to add to the menu. One that's on it stays in the list, marked, so nothing jumps. */
export default function AddPanel({ recipes, failed, onRetry, onMenu, adding, filters, onFilters, onAdd, onNew }: Props) {
  const matching = (recipes ?? []).filter(r => matchesSearch(r, filters.q)).sort(byName);
  // A drink on the menu shows whatever its stock, or a search for it would seem to lose it.
  const shown = filters.canMake ? matching.filter(r => canMakeNow(r) || onMenu.has(r.id)) : matching;
  const hidden = matching.length - shown.length;

  return (
    <>
      <SearchBox
        label="Search recipes to add"
        placeholder={recipes?.length ? `Search your ${recipes.length} recipes` : 'Search your recipes'}
        value={filters.q}
        onChange={q => onFilters({ ...filters, q })}
      />
      <div className="planner-chips">
        <button type="button" className="chip" aria-pressed={filters.canMake} onClick={() => onFilters({ ...filters, canMake: true })}>Can make now</button>
        <button type="button" className="chip" aria-pressed={!filters.canMake} onClick={() => onFilters({ ...filters, canMake: false })}>Everything</button>
      </div>
      <button type="button" className="link-button planner-new" onClick={onNew}>+ New recipe, added to this menu</button>

      {failed ? (
        <div className="library-message">
          <p role="alert">Your recipes didn't load.</p>
          <Button size="sm" onClick={onRetry}>Try again</Button>
        </div>
      ) : !recipes ? <p className="library-message" role="status">Loading your recipes…</p> : (
        <>
          {shown.length > 0 && (
            <ul className="planner-pool" aria-label="Your recipes">
              {shown.map(r => (
                <li key={r.id} className="planner-pool-row">
                  <DrinkTile recipe={r} size={28} />
                  <span className="library-row-text">
                    <span className="library-row-name">{r.name}</span>
                    <span className="library-row-summary">{summary(r)}</span>
                  </span>
                  {onMenu.has(r.id) ? <span className="tag tag--ok">On the menu</span> : (
                    <button type="button" className="planner-add" onClick={() => onAdd(r)} disabled={adding.has(r.id)} aria-label={`Add ${r.name}`}>+</button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {!shown.length && (
            <p className="library-message">
              {!recipes.length ? 'No recipes yet. Make your first one above.' : filters.q ? `Nothing${hidden ? ' you can make now' : ''} matches “${filters.q}”.` : "Nothing you can make with what's in stock."}
            </p>
          )}
          {hidden > 0 && (
            <button type="button" className="link-button planner-hidden" onClick={() => onFilters({ ...filters, canMake: false })}>
              + {hidden} more you're missing something for
            </button>
          )}
        </>
      )}
    </>
  );
}
