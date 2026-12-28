import { Link } from 'react-router-dom';
import { useRememberedScroll } from '../../hooks/useRememberedScroll';
import Button from '../ui/Button';
import LoadingSpinner from '../ui/LoadingSpinner';
import Select from '../ui/Select';
import LoadFailed from './LoadFailed';
import StockPicker from './StockPicker';
import TickedBar from './TickedBar';
import { categoryValue, NO_FILTERS, SCROLL_KEYS, sortedCategories, type SortKey } from './ingredients';
import type { WideViewProps } from './ingredientsContext';

const COLUMNS: { key: SortKey; label: string }[] = [
  { key: 'name', label: 'Name' },
  { key: 'category', label: 'Category' },
  { key: 'stock', label: 'How much is left' },
  { key: 'used', label: 'Used in' },
];

/**
 * The Table view, for sorting a bar out quickly: change a category or stock level right in
 * the row, or tick several and change them together. Desktop and tablet only. Ticks apply
 * to what's shown: a filter that hides a ticked row unticks it.
 */
export default function IngredientTable({ data, error, retry, filters, update, shown, ticks, selectedId, search }: WideViewProps) {
  useRememberedScroll(SCROLL_KEYS.table, data !== null, true);
  const { ticked, selected, tick, tickOnly, change, toggleBuy } = ticks;
  const allTicked = shown.length > 0 && selected.length === shown.length;

  const rowCategoryOptions = [
    { value: '', label: 'No category' },
    ...sortedCategories(data?.categories ?? []).map(c => ({ value: String(c.id), label: c.name })),
  ];

  const sortBy = (key: SortKey) =>
    update(filters.sort === key ? { desc: !filters.desc } : { sort: key, desc: false });

  if (error) return <LoadFailed error={error} retry={retry} />;
  if (!data) return <LoadingSpinner label="Loading ingredients…" />;
  if (data.ingredients.length === 0) {
    return (
      <div className="library-message">
        <p>No ingredients yet.</p>
        <Link to={{ pathname: '/ingredients/new', search }}>Add your first ingredient</Link>
      </div>
    );
  }

  return (
    <div className="ingredients-table-wrap">
      {shown.length === 0 ? (
        <div className="library-message">
          <p>Nothing matches.</p>
          <Button variant="secondary" size="sm" onClick={() => update(NO_FILTERS)}>Clear filters</Button>
        </div>
      ) : (
        <table className="ingredients-table">
          <thead>
            <tr>
              <th className="ingredients-table-tick">
                <input
                  type="checkbox"
                  aria-label={allTicked ? 'Untick all' : 'Tick all shown'}
                  checked={allTicked}
                  ref={el => { if (el) el.indeterminate = selected.length > 0 && !allTicked; }}
                  onChange={() => tickOnly(allTicked ? [] : shown)}
                />
              </th>
              {COLUMNS.map(col => (
                <th
                  key={col.key}
                  className={`ingredients-table-${col.key}`}
                  aria-sort={filters.sort === col.key ? (filters.desc ? 'descending' : 'ascending') : undefined}
                >
                  <button type="button" onClick={() => sortBy(col.key)}>
                    {col.label}
                    <span aria-hidden="true" className="ingredients-sort-arrow">
                      {filters.sort === col.key ? (filters.desc ? '↓' : '↑') : ''}
                    </span>
                  </button>
                </th>
              ))}
              <th className="ingredients-table-buy">Buy list</th>
            </tr>
          </thead>
          <tbody>
            {shown.map(i => {
              const onList = data.buyList.has(i.id);
              return (
                <tr key={i.id} data-ticked={ticked.has(i.id) || undefined} aria-current={i.id === selectedId ? 'true' : undefined}>
                  <td className="ingredients-table-tick">
                    <input type="checkbox" aria-label={`Tick ${i.name}`} checked={ticked.has(i.id)} onChange={e => tick(i.id, e.target.checked)} />
                  </td>
                  <th scope="row" className="ingredients-table-name">
                    <Link to={{ pathname: `/ingredients/${i.id}`, search }}>{i.name}</Link>
                    {i.is_generic && <span className="tag tag--info">Any</span>}
                  </th>
                  <td className="ingredients-table-category">
                    <Select
                      size="sm"
                      label={`Category for ${i.name}`}
                      value={categoryValue(i.category?.id)}
                      options={rowCategoryOptions}
                      onChange={v => change(i, { category_id: v ? Number(v) : null })}
                    />
                  </td>
                  <td className="ingredients-table-stock">
                    <StockPicker
                      size="sm"
                      label={`How much ${i.name} is left`}
                      value={i.stock_level}
                      onChange={level => change(i, { stock_level: level })}
                    />
                  </td>
                  <td className="ingredients-table-used">{i.recipe_count ?? 0}</td>
                  <td className="ingredients-table-buy">
                    <button
                      type="button"
                      className="ingredients-buy-toggle"
                      aria-pressed={onList}
                      aria-label={`${i.name} on the buy list`}
                      onClick={() => toggleBuy(i)}
                    >
                      {onList ? '✓ To buy' : '+ Add'}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      <TickedBar ticks={ticks} categories={data.categories} moveLabel="Set category" />
    </div>
  );
}
