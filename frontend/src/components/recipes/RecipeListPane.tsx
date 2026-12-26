import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigationType, useSearchParams } from 'react-router-dom';
import type { LibraryRecipe } from '../../types/cocktails';
import Button from '../ui/Button';
import GlassIcon from '../ui/GlassIcon';
import LoadingSpinner from '../ui/LoadingSpinner';
import Select from '../ui/Select';
import {
  applyFilters, groupByLetter, isFiltered, isOut, letterOf, readFilters, SCROLL_KEY, summary, usedCategories, writeFilters,
  type LibraryFilters, type SortKey,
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
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigationType = useNavigationType();

  // The search box keeps its own text: the address updates a moment behind each keystroke,
  // and a box that read from it would drop letters typed in between. The box takes the
  // address's text only on a navigation the list didn't make itself (Back, a link, the nav).
  // The list's own updates are replaces marked fromList; Back to an entry that still carries
  // the mark is a POP, so it counts.
  const [draft, setDraft] = useState(() => readFilters(params).q);
  const [seenKey, setSeenKey] = useState(location.key);
  if (location.key !== seenKey) {
    setSeenKey(location.key);
    const ownUpdate = navigationType === 'REPLACE' && (location.state as { fromList?: boolean } | null)?.fromList;
    if (!ownUpdate) setDraft(readFilters(params).q);
  }
  const filters: LibraryFilters = { ...readFilters(params), q: draft };

  const update = (patch: Partial<LibraryFilters>) => {
    if (patch.q !== undefined) setDraft(patch.q);
    setParams(writeFilters({ ...filters, ...patch }), { replace: true, state: { fromList: true } });
  };

  // Clearing keeps the sort: it's how you like the list, not a filter.
  const clearFilters = () => update({ q: '', category: null, canMake: false, onMenu: false });

  const searchBox = useRef<HTMLInputElement>(null);
  const [currentLetter, setCurrentLetter] = useState<string | null>(null);
  const scroller = useRememberedScroll(recipes !== null, phone);
  useSlashToSearch(searchBox);

  const shown = recipes ? applyFilters(recipes, filters) : [];
  const byName = filters.sort === 'name';
  const groups = byName ? groupByLetter(shown) : [{ letter: '', recipes: shown }];
  const categories = recipes ? usedCategories(recipes) : [];
  // A filter can remove the letter last scrolled to; then the first letter shown is current.
  const activeLetter = groups.some(g => g.letter === currentLetter) ? currentLetter : groups[0]?.letter;
  const query = writeFilters(filters).toString();
  const search = query ? `?${query}` : '';

  const onScroll = () => {
    const el = scroller.current;
    if (!el || !byName) return;
    let current: string | null = null;
    for (const heading of el.querySelectorAll<HTMLElement>('[data-letter]')) {
      if (heading.offsetTop <= el.scrollTop + 8) current = heading.dataset.letter ?? null;
    }
    setCurrentLetter(current);
  };

  const jumpTo = (letter: string) => {
    document.getElementById(`recipes-letter-${letter}`)?.scrollIntoView?.({ block: 'start' });
    setCurrentLetter(letter);
  };

  return (
    <section className="library-list" aria-label="Recipe list">
      <div className="library-list-head">
        <h1 className="page-title">
          Recipes {recipes && <span className="library-count">{recipes.length}</span>}
        </h1>

        <label className="library-search">
          <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
            <circle cx="9" cy="9" r="6" fill="none" stroke="currentColor" strokeWidth="2.2" />
            <path d="M14 14L18 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
          <input
            ref={searchBox}
            type="search"
            aria-label="Search recipes"
            placeholder="Search drinks, ingredients, garnish…"
            value={filters.q}
            onChange={e => update({ q: e.target.value })}
          />
          {!phone && !filters.q && <kbd aria-hidden="true">/</kbd>}
        </label>

        <div className="library-chips" role="group" aria-label="Filters">
          <button type="button" className="chip" aria-pressed={filters.canMake} onClick={() => update({ canMake: !filters.canMake })}>
            Can make now
          </button>
          <button type="button" className="chip" aria-pressed={filters.onMenu} onClick={() => update({ onMenu: !filters.onMenu })}>
            On a menu
          </button>
          {categories.map(c => (
            <button
              key={c.id}
              type="button"
              className="chip"
              aria-pressed={filters.category === c.id}
              onClick={() => update({ category: filters.category === c.id ? null : c.id })}
            >
              {c.name}
            </button>
          ))}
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
        <div className="library-scroller" ref={scroller} onScroll={onScroll}>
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
                  {group.recipes.map(r => {
                    const missing = r.ingredients.filter(isOut).length;
                    return (
                      <li key={r.id}>
                        <Link
                          to={{ pathname: `/recipes/${r.id}`, search }}
                          className="library-row"
                          aria-current={r.id === selectedId ? 'page' : undefined}
                        >
                          <span className="library-row-glass">
                            {r.glass
                              ? <GlassIcon glass={r.glass} size={36} tooltip={false} />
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
          <nav className="library-rail" aria-label="Jump to letter">
            {groups.map(g => (
              <button
                key={g.letter}
                type="button"
                aria-label={`Jump to ${g.letter}`}
                aria-current={activeLetter === g.letter ? 'true' : undefined}
                onClick={() => jumpTo(g.letter)}
              >
                {g.letter}
              </button>
            ))}
          </nav>
        )}
      </div>
    </section>
  );
}

/**
 * Coming back to the list (Back, or the recipe's own "← Recipes") returns to where it was
 * scrolled. Arriving fresh, from the nav, starts at the top. The list scrolls inside its
 * own column on desktop and with the page on a phone.
 */
function useRememberedScroll(ready: boolean, phone: boolean) {
  const scroller = useRef<HTMLDivElement>(null);
  const navigationType = useNavigationType();
  const { state } = useLocation();
  // How this visit to the list began. Fixed at arrival, so later filter changes (which
  // replace the address) don't count as coming back.
  const [returning] = useState(
    () => navigationType === 'POP' || (state as { backToList?: boolean } | null)?.backToList === true,
  );

  useLayoutEffect(() => {
    if (!ready) return;
    const el = scroller.current;
    const saved = Number(sessionStorage.getItem(SCROLL_KEY) ?? 0);
    if (returning && saved > 0) {
      if (phone) window.scrollTo?.(0, saved);
      else el?.scrollTo?.({ top: saved });
    }
    return () => {
      sessionStorage.setItem(SCROLL_KEY, String(phone ? window.scrollY : el?.scrollTop ?? 0));
    };
  }, [ready, phone, returning]);

  return scroller;
}

/** "/" anywhere but a text field puts the cursor in the search box. */
function useSlashToSearch(box: React.RefObject<HTMLInputElement | null>) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement;
      if (target.closest('input, textarea, select, [contenteditable="true"]')) return;
      e.preventDefault();
      box.current?.focus();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [box]);
}
