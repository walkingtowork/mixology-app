import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import RecipeForm from './RecipeForm';
import { IMPORT_TEXT_KEY, type RecipeDraft } from './recipeDraft';

/** /recipes/new and /recipes/:id/edit: the recipe form as a page of the library. */
export default function RecipeEditor() {
  const { id } = useParams<{ id?: string }>();
  const recipeId = id ? Number(id) : null;
  const navigate = useNavigate();
  const location = useLocation();
  const { search } = location;
  // A recipe read from a paste ("Edit before saving" on the import page), for a new recipe only.
  // Read once: the address keeps it, so a reload reopens the same draft.
  const [draft] = useState(() => (recipeId ? undefined : (location.state as { draft?: RecipeDraft } | null)?.draft));

  /** Back to the recipe (or the list), with the library's filters and scroll. */
  const leave = (to: number | null) =>
    navigate({ pathname: to ? `/recipes/${to}` : '/recipes', search }, { state: { backToList: true } });

  return (
    <RecipeForm
      recipeId={recipeId}
      draft={draft}
      className="page"
      back={draft ? (
        <Link to={{ pathname: '/recipes/import', search }} className="back-link">‹ Back to what you pasted</Link>
      ) : (
        <Link to={{ pathname: recipeId ? `/recipes/${recipeId}` : '/recipes', search }} state={{ backToList: true }} className="back-link">
          ‹ {recipeId ? 'Back to the recipe' : 'Recipes'}
        </Link>
      )}
      backOnError={<Link to={{ pathname: '/recipes', search }}>← Recipes</Link>}
      hint={!recipeId && !draft && (
        <p className="muted">
          Found one online? <Link to={{ pathname: '/recipes/import', search }}>Paste it in</Link> instead of typing it.
        </p>
      )}
      onCancel={() => leave(recipeId)}
      onSaved={saved => {
        if (draft) sessionStorage.removeItem(IMPORT_TEXT_KEY);   // the paste is a recipe now
        leave(saved.id);
      }}
    />
  );
}
