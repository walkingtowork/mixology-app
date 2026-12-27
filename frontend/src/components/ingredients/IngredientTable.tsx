import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Ingredient, StockLevel } from '../../types/cocktails';
import { useRememberedScroll } from '../../hooks/useRememberedScroll';
import Button from '../ui/Button';
import LoadingSpinner from '../ui/LoadingSpinner';
import Select from '../ui/Select';
import LoadFailed from './LoadFailed';
import StockPicker from './StockPicker';
import {
  applyFilters, categoryValue, NO_FILTERS, SCROLL_KEYS, sortedCategories, STOCK_LEVELS,
  type IngredientFilters, type SortKey,
} from './ingredients';
import type { IngredientChange } from './ingredientsContext';
import type { IngredientsData } from './useIngredientsData';

interface Props {
  data: IngredientsData | null;
  error: string | null;
  retry: () => void;
  filters: IngredientFilters;
  update: (patch: Partial<IngredientFilters>) => void;
  selectedId: number | null;
  search: string;
  save: (id: number, change: IngredientChange) => Promise<string | null>;
  setOnBuyList: (id: number, on: boolean) => Promise<string | null>;
}

const COLUMNS: { key: SortKey; label: string }[] = [
  { key: 'name', label: 'Name' },
  { key: 'category', label: 'Category' },
  { key: 'stock', label: 'How much is left' },
  { key: 'used', label: 'Used in' },
];

const count = (n: number) => `${n} ${n === 1 ? 'ingredient' : 'ingredients'}`;

/**
 * The Table view, for sorting a bar out quickly: change a category or stock level right in
 * the row, or tick several and change them together. Desktop and tablet only. Ticks apply
 * to what's shown: a filter that hides a ticked row unticks it.
 */
export default function IngredientTable({ data, error, retry, filters, update, selectedId, search, save, setOnBuyList }: Props) {
  useRememberedScroll(SCROLL_KEYS.table, data !== null, true);
  const [ticked, setTicked] = useState<Set<number>>(() => new Set());
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const shown = data
    ? applyFilters(data.ingredients, filters, id => data.buyList.has(id), { key: filters.sort, desc: filters.desc })
    : [];
  const visible = new Set(shown.map(i => i.id));
  if ([...ticked].some(id => !visible.has(id))) setTicked(new Set([...ticked].filter(id => visible.has(id))));
  const selected = shown.filter(i => ticked.has(i.id));
  const allTicked = shown.length > 0 && selected.length === shown.length;

  const categories = data ? sortedCategories(data.categories) : [];
  const rowCategoryOptions = [
    { value: '', label: 'No category' },
    ...categories.map(c => ({ value: String(c.id), label: c.name })),
  ];

  const tick = (id: number, on: boolean) => {
    const next = new Set(ticked);
    if (on) next.add(id); else next.delete(id);
    setTicked(next);
  };

  const sortBy = (key: SortKey) =>
    update(filters.sort === key ? { desc: !filters.desc } : { sort: key, desc: false });

  const changeRow = async (i: Ingredient, change: IngredientChange) => {
    setStatus(null);
    setProblem(await save(i.id, change));
  };

  const toggleBuy = async (i: Ingredient) => {
    setStatus(null);
    setProblem(await setOnBuyList(i.id, !data?.buyList.has(i.id)));
  };

  /** Run one change over every ticked row, then say how it went. Rows that failed stay ticked. */
  const changeTicked = async (run: (i: Ingredient) => Promise<string | null>, done: (n: number) => string) => {
    if (busy) return;
    const targets = selected;
    setBusy(true);
    setStatus(null);
    setProblem(null);
    const results = await Promise.all(targets.map(run));
    setBusy(false);
    const failed = targets.filter((_, k) => results[k]);
    if (failed.length === 0) {
      setStatus(done(targets.length));
      setTicked(new Set());
    } else {
      setProblem(`Couldn't change ${failed.map(i => i.name).join(', ')}: ${results.find(Boolean)}`);
      setTicked(new Set(failed.map(i => i.id)));
    }
  };

  const setCategory = (value: string) => {
    const id = value === 'none' ? null : Number(value);
    const name = categories.find(c => c.id === id)?.name;
    changeTicked(i => save(i.id, { category_id: id }), n => (name ? `Moved ${count(n)} to ${name}.` : `Took ${count(n)} out of their categories.`));
  };

  const setStock = (value: string) => {
    const level = Number(value) as StockLevel;
    const label = STOCK_LEVELS.find(s => s.value === level)?.label ?? '';
    changeTicked(i => save(i.id, { stock_level: level }), n => `Set ${count(n)} to ${label}.`);
  };

  const addTickedToBuyList = () => {
    changeTicked(
      async i => (data?.buyList.has(i.id) ? null : setOnBuyList(i.id, true)),
      n => `Added ${count(n)} to the buy list.`,
    );
  };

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
      <p role="status" className="ingredients-table-status">{status}</p>
      {problem && <p role="alert" className="form-error">{problem}</p>}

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
                  onChange={() => setTicked(allTicked ? new Set() : new Set(shown.map(i => i.id)))}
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
                      onChange={v => changeRow(i, { category_id: v ? Number(v) : null })}
                    />
                  </td>
                  <td className="ingredients-table-stock">
                    <StockPicker
                      size="sm"
                      label={`How much ${i.name} is left`}
                      value={i.stock_level}
                      onChange={level => changeRow(i, { stock_level: level })}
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

      {selected.length > 0 && (
        <div className="ingredients-bulk" role="group" aria-label="Change the ticked ingredients">
          <span className="ingredients-bulk-count">{selected.length} ticked</span>
          <Select
            size="sm"
            label="Set category"
            className="ingredients-bulk-select"
            placeholder="Set category"
            value=""
            options={[{ value: 'none', label: 'No category' }, ...categories.map(c => ({ value: String(c.id), label: c.name }))]}
            onChange={setCategory}
          />
          <Select
            size="sm"
            label="Set stock"
            className="ingredients-bulk-select"
            placeholder="Set stock"
            value=""
            options={STOCK_LEVELS.map(s => ({ value: String(s.value), label: s.label }))}
            onChange={setStock}
          />
          <Button size="sm" variant="secondary" disabled={busy} onClick={addTickedToBuyList}>Add to buy list</Button>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => setTicked(new Set())}>Untick all</Button>
        </div>
      )}
    </div>
  );
}
