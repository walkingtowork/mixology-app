import { Link } from 'react-router-dom';
import type { BuyListItem, Ingredient } from '../../types/cocktails';
import { useCurrentLetter } from '../../hooks/useCurrentLetter';
import { useRememberedScroll } from '../../hooks/useRememberedScroll';
import { groupByLetter } from '../../utils/letters';
import Button from '../ui/Button';
import LetterRail from '../ui/LetterRail';
import LoadingSpinner from '../ui/LoadingSpinner';
import LoadFailed from './LoadFailed';
import StockMark from './StockMark';
import { applyFilters, NO_FILTERS, SCROLL_KEYS, type IngredientFilters } from './ingredients';

interface Props {
  ingredients: Ingredient[] | null;
  buyList: Map<number, BuyListItem>;
  error: string | null;
  retry: () => void;
  filters: IngredientFilters;
  update: (patch: Partial<IngredientFilters>) => void;
  selectedId: number | null;
  search: string;
  phone: boolean;
}

/** The List view: every ingredient A–Z under letters, opening beside the list. */
export default function IngredientListView({ ingredients, buyList, error, retry, filters, update, selectedId, search, phone }: Props) {
  const scroller = useRememberedScroll(SCROLL_KEYS.list, ingredients !== null, phone);
  const shown = ingredients ? applyFilters(ingredients, filters, id => buyList.has(id)) : [];
  const groups = groupByLetter(shown);
  const letters = useCurrentLetter(scroller, groups.map(g => g.letter), 'ingredients-letter');
  // Inside one category every row would say the same, so the row leaves it out.
  const showCategory = typeof filters.category !== 'number';

  return (
    <div className="library-body">
      <div className="library-scroller" ref={scroller} onScroll={letters.onScroll}>
        {error ? (
          <LoadFailed error={error} retry={retry} />
        ) : !ingredients ? (
          <LoadingSpinner label="Loading ingredients…" />
        ) : ingredients.length === 0 ? (
          <div className="library-message">
            <p>No ingredients yet.</p>
            <Link to={{ pathname: '/ingredients/new', search }}>Add your first ingredient</Link>
          </div>
        ) : shown.length === 0 ? (
          <div className="library-message">
            <p>Nothing matches.</p>
            <Button variant="secondary" size="sm" onClick={() => update(NO_FILTERS)}>Clear filters</Button>
          </div>
        ) : (
          groups.map(group => (
            <div key={group.letter} role="group" aria-labelledby={`ingredients-letter-${group.letter}`}>
              <h2 className="library-letter" id={`ingredients-letter-${group.letter}`} data-letter={group.letter}>
                {group.letter}
              </h2>
              <ul className="library-rows">
                {group.items.map(i => (
                  <li key={i.id}>
                    <Link
                      to={{ pathname: `/ingredients/${i.id}`, search }}
                      className="library-row ingredient-row"
                      aria-current={i.id === selectedId ? 'page' : undefined}
                    >
                      <span className="library-row-text">
                        <span className="library-row-name">{i.name}</span>
                        <span className="library-row-summary">
                          {[showCategory && (i.category?.name ?? 'No category'), usedIn(i.recipe_count ?? 0)].filter(Boolean).join(' · ')}
                        </span>
                      </span>
                      {buyList.has(i.id) && <span className="tag tag--info">To buy</span>}
                      <StockMark level={i.stock_level} />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </div>

      {!phone && groups.length > 1 && (
        <LetterRail letters={groups.map(g => g.letter)} active={letters.active} onJump={letters.jumpTo} />
      )}
    </div>
  );
}

const usedIn = (n: number) => (n === 0 ? 'Not in a recipe yet' : `In ${n} ${n === 1 ? 'recipe' : 'recipes'}`);
