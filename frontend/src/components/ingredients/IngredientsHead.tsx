import { useRef } from 'react';
import { Link } from 'react-router-dom';
import type { BuyListItem, Ingredient, IngredientCategory } from '../../types/cocktails';
import { useSlashToSearch } from '../../hooks/useSlashToSearch';
import SearchBox from '../ui/SearchBox';
import Select from '../ui/Select';
import {
  applyFilters, counts, countByCategory, ingredientsLabel, isFiltered, NO_FILTERS, PHONE_VIEWS, sortedCategories, VIEWS,
  type IngredientFilters, type IngredientView,
} from './ingredients';

interface Props {
  ingredients: Ingredient[] | null;
  categories: IngredientCategory[];
  buyList: Map<number, BuyListItem>;
  filters: IngredientFilters;
  update: (patch: Partial<IngredientFilters>) => void;
  view: IngredientView;
  phone: boolean;
  search: string;
}

/** The top of the Ingredients page, the same in every view: title, views, search, filters. */
export default function IngredientsHead({ ingredients, categories, buyList, filters, update, view, phone, search }: Props) {
  const box = useRef<HTMLInputElement>(null);
  useSlashToSearch(box);

  const onBuyList = (id: number) => buyList.has(id);
  const n = ingredients ? counts(ingredients, onBuyList) : null;
  const shown = ingredients ? applyFilters(ingredients, filters, onBuyList).length : 0;
  const perCategory = ingredients ? countByCategory(ingredients) : new Map<number, number>();

  const categoryOptions = [
    { value: 'all', label: 'All categories' },
    ...(n?.uncategorized || filters.category === 'none' ? [{ value: 'none', label: 'No category', hint: String(n?.uncategorized ?? 0) }] : []),
    ...sortedCategories(categories).map(c => ({ value: String(c.id), label: c.name, hint: String(perCategory.get(c.id) ?? 0) })),
  ];

  return (
    <div className={`ingredients-head ingredients-head--${phone || view === 'list' ? 'list' : 'wide'}`}>
      <div className="ingredients-title-row">
        <h1 className="page-title">
          Ingredients {ingredients && <span className="library-count">{ingredients.length}</span>}
        </h1>
        <div className="ingredients-views" role="group" aria-label="View">
          {(phone ? PHONE_VIEWS : VIEWS).map(v => (
            <button key={v.value} type="button" aria-pressed={view === v.value} onClick={() => update({ view: v.value })}>
              {v.label}
            </button>
          ))}
        </div>
      </div>

      <div className="ingredients-actions">
        <Link to={{ pathname: '/ingredients/categories', search }} className="btn btn-secondary btn-sm">Manage categories</Link>
        <Link to={{ pathname: '/ingredients/new', search }} className="btn btn-primary btn-sm">+ Add ingredient</Link>
      </div>

      <SearchBox
        label="Search ingredients"
        placeholder="Search ingredients and categories…"
        value={filters.q}
        onChange={q => update({ q })}
        slashHint={!phone}
        inputRef={box}
      />

      <div className="library-chips" role="group" aria-label="Filters">
          <button type="button" className="chip" aria-pressed={filters.low} onClick={() => update({ low: !filters.low })}>
            Running low {n && <span className="chip-count">{n.low}</span>}
          </button>
          <button type="button" className="chip" aria-pressed={filters.buy} onClick={() => update({ buy: !filters.buy })}>
            On buy list {n && <span className="chip-count">{n.buy}</span>}
          </button>
          {(n?.uncategorized || filters.category === 'none') ? (
            <button
              type="button"
              className="chip"
              aria-pressed={filters.category === 'none'}
              onClick={() => update({ category: filters.category === 'none' ? null : 'none' })}
            >
              No category {n && <span className="chip-count">{n.uncategorized}</span>}
            </button>
          ) : null}
      </div>

      <div className="library-status">
        <span className="ingredients-status-text">
          <span aria-live="polite">
            {ingredients && (isFiltered(filters)
              ? `Showing ${shown} of ${ingredients.length}`
              : ingredientsLabel(ingredients.length))}
          </span>
          {/* With nothing shown, the list's own "Clear filters" is the one to use. */}
          {isFiltered(filters) && shown > 0 && (
            <button type="button" className="link-button" onClick={() => update(NO_FILTERS)}>Clear filters</button>
          )}
        </span>
        <Select
          label="Filter by category"
          size="sm"
          className="ingredients-category-filter"
          value={filters.category === null ? 'all' : String(filters.category)}
          options={categoryOptions}
          onChange={v => update({ category: v === 'all' ? null : v === 'none' ? 'none' : Number(v) })}
        />
      </div>
    </div>
  );
}
