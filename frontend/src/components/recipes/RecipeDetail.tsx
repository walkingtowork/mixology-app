import { useEffect, useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { deleteRecipe, fetchRecipe } from '../../services/cocktailsApi';
import { GLASS_LABELS, type LibraryRecipe, type RecipeIngredient } from '../../types/cocktails';
import Button from '../ui/Button';
import GlassIcon from '../ui/GlassIcon';
import LoadingSpinner from '../ui/LoadingSpinner';
import { drinkColor, drinkVar, tintStyle } from '../../utils/drinkColors';
import { letterOf } from '../../utils/letters';
import { formatMeasure, isLow, isOut } from './library';
import type { LibraryContext } from './RecipeLibrary';
import './RecipeDetail.css';

function StockTag({ ri }: { ri: RecipeIngredient }) {
  if (isOut(ri)) return <span className="tag tag--danger">Out</span>;
  if (isLow(ri)) return <span className="tag tag--warm">Running low</span>;
  return <span className="tag tag--ok">In stock</span>;
}

/** One recipe, opened from the library: beside the list on desktop, its own page on a phone. */
export default function RecipeDetail() {
  const { id } = useParams<{ id: string }>();
  const recipeId = Number(id);
  const navigate = useNavigate();
  const { phone, listSearch, recipes, onDeleted } = useOutletContext<LibraryContext>();
  // The list already has this recipe, so show its copy at once and refresh it behind. Opened
  // straight from its address, before the list has loaded, it waits for its own fetch.
  const fromList = recipes?.find(r => r.id === recipeId) ?? null;
  const [recipe, setRecipe] = useState<LibraryRecipe | null>(fromList);
  const [loading, setLoading] = useState(!fromList);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // The route remounts this per recipe id (key in App.tsx), so each recipe starts afresh.
  useEffect(() => {
    let ignore = false;
    fetchRecipe(recipeId)
      .then(data => { if (!ignore) setRecipe(data); })
      .catch(err => { if (!ignore) setError(err instanceof Error ? err.message : 'Failed to load recipe'); })
      .finally(() => { if (!ignore) setLoading(false); });
    return () => { ignore = true; };
  }, [recipeId]);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteRecipe(recipeId);
      onDeleted(recipeId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete recipe');
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  const back = phone && (
    <Link to={{ pathname: '/recipes', search: listSearch }} state={{ backToList: true }} className="recipe-back">
      ← Recipes
    </Link>
  );

  if (loading) return <div className="recipe-detail">{back}<LoadingSpinner label="Loading recipe…" /></div>;

  if (error || !recipe) {
    return (
      <div className="recipe-detail">
        {back}
        <p role="alert" className="recipe-error">{error ?? 'Recipe not found.'}</p>
      </div>
    );
  }

  const menuCount = recipe.menus.length;
  const color = drinkColor(recipe);

  return (
    <article className="recipe-detail" aria-labelledby="recipe-title">
      {back}

      <header className="recipe-hero">
        <div className="recipe-hero-tile" style={recipe.glass ? undefined : tintStyle(color)}>
          {recipe.glass
            ? <GlassIcon glass={recipe.glass} size={96} liquid={drinkVar(color)} />
            : <span className="recipe-initial" aria-hidden="true">{letterOf(recipe.name)}</span>}
        </div>
        <div className="recipe-hero-text">
          <h1 id="recipe-title" className="recipe-title">{recipe.name}</h1>
          <div className="recipe-tags">
            {recipe.glass && <span className="tag tag--plain">{GLASS_LABELS[recipe.glass]}</span>}
            {recipe.garnish && <span className="tag tag--plain">{recipe.garnish}</span>}
            {menuCount > 0 && <span className="tag tag--warm">On {menuCount} {menuCount === 1 ? 'menu' : 'menus'}</span>}
          </div>
          <div className="recipe-actions">
            <Button variant="primary" onClick={() => navigate({ pathname: `/recipes/${recipeId}/edit`, search: listSearch })}>Edit recipe</Button>
            {confirmDelete ? (
              <span className="recipe-confirm">
                <span className="muted">Delete this recipe?</span>
                <Button variant="danger" size="sm" onClick={handleDelete} disabled={deleting}>
                  {deleting ? 'Deleting…' : 'Yes, delete'}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)} disabled={deleting}>
                  Cancel
                </Button>
              </span>
            ) : (
              <Button variant="ghost" onClick={() => setConfirmDelete(true)}>Delete</Button>
            )}
          </div>
        </div>
      </header>

      <div className="recipe-grid">
        <section className="card" aria-labelledby="recipe-ingredients">
          <h2 id="recipe-ingredients" className="section-title">Ingredients</h2>
          {recipe.ingredients.length === 0 ? (
            <p className="muted">No ingredients yet.</p>
          ) : (
            <ul className="recipe-ingredients">
              {recipe.ingredients.map(ri => (
                <li key={ri.id}>
                  <span className="recipe-measure">{formatMeasure(ri.amount, ri.unit)}</span>
                  <span className="recipe-ingredient-name">{ri.ingredient.name}</span>
                  <StockTag ri={ri} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="recipe-side">
          {recipe.notes && (
            <section className="card" aria-labelledby="recipe-notes">
              <h2 id="recipe-notes" className="section-title">Notes</h2>
              <p className="recipe-notes">{recipe.notes}</p>
            </section>
          )}
          {menuCount > 0 && (
            <section className="card" aria-labelledby="recipe-menus">
              <h2 id="recipe-menus" className="section-title">On menus</h2>
              <ul className="recipe-menus">
                {recipe.menus.map(m => <li key={m.id}><Link to={`/menus/${m.id}`}>{m.name}</Link></li>)}
              </ul>
            </section>
          )}
          {recipe.source_url && (
            <section className="card" aria-labelledby="recipe-source">
              <h2 id="recipe-source" className="section-title">Source</h2>
              <a href={recipe.source_url} target="_blank" rel="noopener noreferrer" className="recipe-source">
                {sourceLabel(recipe.source_url)} →
              </a>
            </section>
          )}
        </div>
      </div>
    </article>
  );
}

/** "punchdrink.com" rather than the whole address. */
function sourceLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'View source';
  }
}
