import { Link } from 'react-router-dom';
import { useRememberedScroll } from '../../hooks/useRememberedScroll';
import { ingredientColor } from '../../utils/drinkColors';
import Button from '../ui/Button';
import LoadingSpinner from '../ui/LoadingSpinner';
import Bottle from './Bottle';
import LoadFailed from './LoadFailed';
import StockMark from './StockMark';
import TickedBar from './TickedBar';
import { groupByShelf, isFiltered, isRunningLow, NO_FILTERS, SCROLL_KEYS, stockLabel } from './ingredients';
import type { WideViewProps } from './ingredientsContext';

/**
 * The Shelves view: the bar as a back bar, one shelf per category, each bottle filled to its
 * stock level. Tick bottles, then move them to another shelf together. A bottle ticks and its
 * name opens it.
 */
export default function IngredientShelves({ data, error, retry, filters, update, shown, ticks, selectedId, search }: WideViewProps) {
  useRememberedScroll(SCROLL_KEYS.shelves, data !== null, true);

  if (error) return <div className="shelves"><LoadFailed error={error} retry={retry} /></div>;
  if (!data) return <LoadingSpinner label="Loading ingredients…" />;
  if (data.ingredients.length === 0) {
    return (
      <div className="shelves">
        <div className="library-message">
          <p>No ingredients yet.</p>
          <Link to={{ pathname: '/ingredients/new', search }}>Add your first ingredient</Link>
        </div>
      </div>
    );
  }

  // Empty shelves are worth seeing in the whole bar, but not among search results.
  const shelves = groupByShelf(shown, data.categories, !isFiltered(filters));

  return (
    <div className="shelves">
      {shown.length === 0 ? (
        <div className="library-message">
          <p>Nothing matches.</p>
          <Button variant="secondary" size="sm" onClick={() => update(NO_FILTERS)}>Clear filters</Button>
        </div>
      ) : (
        <>
          <p className="shelves-hint muted">Tick bottles to move them to another shelf. A bottle's name opens it.</p>
          <div className="shelves-wall">
            {shelves.map(({ category, items }) => {
              const headingId = `shelf-${category?.id ?? 'none'}`;
              return (
                <div key={headingId} className="shelf" role="group" aria-labelledby={headingId}>
                  <h2 className="shelf-name" id={headingId}>
                    {category?.name ?? 'Not on a shelf yet'} <span className="library-count">{items.length}</span>
                  </h2>
                  <ul className="shelf-bottles">
                    {items.length === 0 && <li className="shelf-empty muted">Nothing here yet</li>}
                    {items.map(i => (
                      <li
                        key={i.id}
                        className="shelf-item"
                        data-ticked={ticks.ticked.has(i.id) || undefined}
                        data-open={i.id === selectedId || undefined}
                      >
                        <label className="shelf-tick">
                          <input
                            type="checkbox"
                            aria-label={`Tick ${i.name}`}
                            checked={ticks.ticked.has(i.id)}
                            onChange={e => ticks.tick(i.id, e.target.checked)}
                          />
                          <Bottle level={i.stock_level} color={ingredientColor(i)} size={84} />
                          {/* The bottle shows the level; only low, out and "to buy" need a word on screen. */}
                          <span className="shelf-item-tags">
                            {isRunningLow(i) ? <StockMark level={i.stock_level} /> : <span className="visually-hidden">{stockLabel(i.stock_level)}</span>}
                            {data.buyList.has(i.id) && <span className="tag tag--info">To buy</span>}
                          </span>
                        </label>
                        <Link
                          to={{ pathname: `/ingredients/${i.id}`, search }}
                          className="shelf-item-name"
                          title={i.name}
                          aria-current={i.id === selectedId ? 'page' : undefined}
                        >
                          {i.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </>
      )}

      <TickedBar ticks={ticks} categories={data.categories} moveLabel="Move to shelf" />
    </div>
  );
}
