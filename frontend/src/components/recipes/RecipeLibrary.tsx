import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';
import { fetchRecipes } from '../../services/cocktailsApi';
import type { LibraryRecipe } from '../../types/cocktails';
import { PHONE_QUERY, useMediaQuery } from '../../hooks/useMediaQuery';
import GlassIcon from '../ui/GlassIcon';
import RecipeListPane from './RecipeListPane';
import './RecipeLibrary.css';

/** What the open recipe (the outlet) can ask of the library around it. */
export interface LibraryContext {
  /** On a phone the list isn't beside the recipe, so the recipe shows its own way back. */
  phone: boolean;
  /** The query string the list was filtered with, to carry back to it. */
  listSearch: string;
  /** The list's recipes, once loaded: the open recipe shows its copy while it refreshes. */
  recipes: LibraryRecipe[] | null;
  /** Take a deleted recipe out of the list and close it. */
  onDeleted: (id: number) => void;
}

/**
 * /recipes and /recipes/:id. On desktop and tablet the list and the open recipe sit side by
 * side, and the list stays mounted while recipes are opened, so its scroll position, search
 * and filters survive. On a phone it is one or the other: the list, or the open recipe.
 */
export default function RecipeLibrary() {
  const { id } = useParams<{ id: string }>();
  const phone = useMediaQuery(PHONE_QUERY);
  const navigate = useNavigate();
  const { search } = useLocation();
  const [recipes, setRecipes] = useState<LibraryRecipe[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const detail = useRef<HTMLElement>(null);

  useEffect(() => {
    let ignore = false;
    fetchRecipes()
      .then(data => { if (!ignore) setRecipes(data); })
      .catch(err => {
        if (ignore) return;
        setError(err instanceof Error ? err.message : 'Failed to load recipes');
        setRecipes([]);
      });
    return () => { ignore = true; };
  }, []);

  // A newly opened recipe starts at its top: the detail column on desktop, the page on a phone.
  useLayoutEffect(() => {
    if (!id) return;
    if (phone) window.scrollTo?.(0, 0);
    else if (detail.current) detail.current.scrollTop = 0;
  }, [id, phone]);

  const onDeleted = useCallback((deleted: number) => {
    setRecipes(rs => rs?.filter(r => r.id !== deleted) ?? rs);
    navigate({ pathname: '/recipes', search });
  }, [navigate, search]);

  const context: LibraryContext = { phone, listSearch: search, recipes, onDeleted };
  const showList = !phone || !id;
  const showDetail = !phone || Boolean(id);

  return (
    <div className="library">
      {showList && <RecipeListPane recipes={recipes} error={error} selectedId={id ? Number(id) : null} phone={phone} />}
      {showDetail && (
        <section className="library-detail" ref={detail} aria-label="Recipe">
          {id ? <Outlet context={context} /> : <NothingOpen />}
        </section>
      )}
    </div>
  );
}

function NothingOpen() {
  return (
    <div className="library-nothing">
      <span className="library-nothing-tile"><GlassIcon glass="coupe" size={72} tooltip={false} /></span>
      <h2 className="section-title">Pick a recipe</h2>
      <p className="muted">Choose one from the list to see it here.</p>
    </div>
  );
}
