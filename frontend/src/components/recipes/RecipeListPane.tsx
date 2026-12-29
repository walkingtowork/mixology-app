import { useRef } from 'react';
import { Link } from 'react-router-dom';
import type { LibraryRecipe } from '../../types/cocktails';
import { useCurrentLetter } from '../../hooks/useCurrentLetter';
import { useListParams } from '../../hooks/useListParams';
import { useRememberedScroll } from '../../hooks/useRememberedScroll';
import { useSlashToSearch } from '../../hooks/useSlashToSearch';
import { groupByLetter, letterOf } from '../../utils/letters';
import { BOTTLE_ICON } from '../layout/nav';
import NavIcon from '../layout/NavIcon';
import Button from '../ui/Button';
import GlassIcon from '../ui/GlassIcon';
import { drinkColor, drinkVar, tintStyle } from '../../utils/drinkColors';
import LetterRail from '../ui/LetterRail';
import LoadingSpinner from '../ui/LoadingSpinner';
import SearchBox from '../ui/SearchBox';
import Select from '../ui/Select';
import {
  applyFilters, isFiltered, isOut, readFilters, SCROLL_KEY, summary, usedCategories, writeFilters,
  type SortKey,
} from './library';

const SORTS = [
  { value: 'name' as const, label: 'A–Z' },
  { value: 'newest' as const, label: 'Newest first' },
];

interface Props {
  recipes: LibraryRecipe[] | null;
  error: string | null;
  selectedId: number | null;
  phone: boolean;
}

export default function RecipeListPane({ recipes, error, selectedId, phone }: Props) {
  const { filters, update, search } = useListParams(readFilters, writeFilters);

  // Clearing keeps the sort: it's how you like the list, not a filter.
  const clearFilters = () => update({ q: '', category: null, canMake: false, onMenu: false });

  const searchBox = useRef<HTMLInputElement>(null);
  const scroller = useRememberedScroll(SCROLL_KEY, recipes !== null, phone);
  useSlashToSearch(searchBox);

  const shown = recipes ? applyFilters(recipes, filters) : [];
  const byName = filters.sort === 'name';
  const groups = byName ? groupByLetter(shown) : [{ letter: '', items: shown }];
  const categories = recipes ? usedCategories(recipes) : [];
  const letters = useCurrentLetter(scroller, groups.map(g => g.letter), 'recipes-letter');

  return (
    <section className="library-list" aria-label="Recipe list">
      <div className="library-list-head">
        <h1 className="page-title">
          Recipes {recipes && <span className="library-count">{recipes.length}</span>}
        </h1>

        <SearchBox
          label="Search recipes"
          placeholder="Search drinks, ingredients, garnish…"
          value={filters.q}
          onChange={q => update({ q })}
          slashHint={!phone}
          inputRef={searchBox}
        />

        <div className="library-chips" role="group" aria-label="Filters">
          <button type="button" className="chip" aria-pressed={filters.canMake} onClick={() => update({ canMake: !filters.canMake })}>
            Can make now
          </button>
          <button type="button" className="chip" aria-pressed={filters.onMenu} onClick={() => update({ onMenu: !filters.onMenu })}>
            On a menu
          </button>
          {categories.length > 0 && (
            <Select
              label="Filter by ingredient"
              variant="chip"
              className="library-ingredient-filter"
              icon={<NavIcon d={BOTTLE_ICON} />}
              placeholder="Ingredient"
              value={filters.category ? String(filters.category) : ''}
              options={[
                { value: 'any', label: 'Any ingredient' },
                ...categories.map(c => ({ value: String(c.id), label: c.name, hint: String(c.count) })),
              ]}
              onChange={v => update({ category: v === 'any' ? null : Number(v) })}
            />
          )}
        </div>

        <div className="library-status">
          <span aria-live="polite">
            {recipes && (isFiltered(filters)
              ? `Showing ${shown.length} of ${recipes.length}`
              : `${recipes.length} ${recipes.length === 1 ? 'recipe' : 'recipes'}`)}
          </span>
          <Select<SortKey>
            label="Sort"
            size="sm"
            className="library-sort"
            value={filters.sort}
            options={SORTS}
            onChange={sort => update({ sort })}
          />
        </div>
      </div>

      <div className="library-body">
        <div className="library-scroller" ref={scroller} onScroll={byName ? letters.onScroll : undefined}>
          {error ? (
            <p role="alert" className="library-message">Couldn't load your recipes: {error}</p>
          ) : !recipes ? (
            <LoadingSpinner label="Loading recipes…" />
          ) : recipes.length === 0 ? (
            <div className="library-message">
              <p>No recipes yet.</p>
              <Link to="/recipes/new">Add your first recipe</Link>
            </div>
          ) : shown.length === 0 ? (
            <div className="library-message">
              <p>Nothing matches.</p>
              <Button variant="secondary" size="sm" onClick={clearFilters}>
                Clear filters
              </Button>
            </div>
          ) : (
            groups.map(group => (
              <div key={group.letter || 'all'} role="group" aria-labelledby={group.letter ? `recipes-letter-${group.letter}` : undefined}>
                {group.letter && (
                  <h2 className="library-letter" id={`recipes-letter-${group.letter}`} data-letter={group.letter}>
                    {group.letter}
                  </h2>
                )}
                <ul className="library-rows">
                  {group.items.map(r => {
                    const missing = r.ingredients.filter(isOut).length;
                    return (
                      <li key={r.id}>
                        <Link
                          to={{ pathname: `/recipes/${r.id}`, search }}
                          className="library-row"
                          aria-current={r.id === selectedId ? 'page' : undefined}
                        >
                          <span className="library-row-glass" style={r.glass ? undefined : tintStyle(drinkColor(r))}>
                            {r.glass
                              ? <GlassIcon glass={r.glass} size={36} tooltip={false} liquid={drinkVar(drinkColor(r))} />
                              : <span className="library-row-initial" aria-hidden="true">{letterOf(r.name)}</span>}
                          </span>
                          <span className="library-row-text">
                            <span className="library-row-name">{r.name}</span>
                            <span className="library-row-summary">{summary(r) || 'No ingredients yet'}</span>
                          </span>
                          {missing > 0 && <span className="tag tag--warm">{missing} out</span>}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))
          )}
        </div>

        {!phone && byName && groups.length > 1 && (
          <LetterRail letters={groups.map(g => g.letter)} active={letters.active} onJump={letters.jumpTo} />
        )}
      </div>
    </section>
  );
}
