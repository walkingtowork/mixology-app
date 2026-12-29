import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { deleteIngredient, fetchIngredientRecipes } from '../../services/cocktailsApi';
import { DRINK_COLOR_LABELS, type Ingredient, type Recipe } from '../../types/cocktails';
import { guessedColor, ingredientColor } from '../../utils/drinkColors';
import Button from '../ui/Button';
import ColorPicker from '../ui/ColorPicker';
import ConfirmModal from '../ui/ConfirmModal';
import LoadingSpinner from '../ui/LoadingSpinner';
import Select from '../ui/Select';
import Bottle from './Bottle';
import StockPicker from './StockPicker';
import { categoryValue, isRunningLow, recipesLabel, sortedCategories, stockLabel } from './ingredients';
import { useIngredientsPage } from './ingredientsContext';

/** One ingredient: how much is left, the buy list, its category, the recipes using it. */
export default function IngredientPanel() {
  const { id } = useParams<{ id: string }>();
  const page = useIngredientsPage();
  const ingredient = page.ingredients?.find(i => i.id === Number(id));

  if (!page.ingredients) return <LoadingSpinner label="Loading ingredient…" />;
  if (!ingredient) {
    return (
      <div className="ingredient-panel">
        <BackLink />
        <p role="alert" className="form-error">That ingredient isn't in your bar. It may have been deleted.</p>
      </div>
    );
  }
  // Keyed, so opening another ingredient starts fresh: no half-typed rename carried over.
  return <Loaded key={ingredient.id} ingredient={ingredient} />;
}

/** On a phone the list isn't beside the panel, so the panel shows the way back to it. */
function BackLink() {
  const { phone, closeTo } = useIngredientsPage();
  if (!phone) return null;
  return <Link to={closeTo} state={{ backToList: true }} className="back-link">‹ Ingredients</Link>;
}

function Loaded({ ingredient }: { ingredient: Ingredient }) {
  const page = useIngredientsPage();
  const id = ingredient.id;
  const buyItem = page.buyList.get(id);
  const [recipes, setRecipes] = useState<Recipe[] | null>(null);
  const [recipesError, setRecipesError] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(ingredient.name);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    let ignore = false;
    fetchIngredientRecipes(id)
      .then(r => { if (!ignore) setRecipes(r); })
      .catch(err => { if (!ignore) setRecipesError(err instanceof Error ? err.message : 'Failed to load'); });
    return () => { ignore = true; };
  }, [id]);

  const run = async (action: () => Promise<string | null>) => {
    setBusy(true);
    setProblem(await action());
    setBusy(false);
  };

  const rename = async () => {
    const trimmed = name.trim();
    if (!trimmed) { setProblem('Give it a name.'); return; }
    if (trimmed === ingredient.name) { setRenaming(false); return; }
    setBusy(true);
    const failed = await page.save(id, { name: trimmed });
    setBusy(false);
    setProblem(failed);
    if (!failed) setRenaming(false);
  };

  // Bought it: off the buy list, and the bottle is full again.
  const bought = () => run(async () => (await page.setOnBuyList(id, false)) ?? page.save(id, { stock_level: 100 }));

  const remove = async () => {
    setConfirmDelete(false);
    setBusy(true);
    try {
      await deleteIngredient(id);
      page.onDeleted(id);
    } catch (err) {
      setProblem(err instanceof Error ? err.message : "Couldn't delete it");
      setBusy(false);
    }
  };

  const used = ingredient.recipe_count ?? recipes?.length ?? 0;
  const categoryOptions = [
    { value: '', label: 'No category' },
    ...sortedCategories(page.categories).map(c => ({ value: String(c.id), label: c.name })),
  ];

  return (
    <div className="ingredient-panel">
      <BackLink />

      <header className="ingredient-panel-head">
        <Bottle level={ingredient.stock_level} color={ingredientColor(ingredient)} size={96} />
        <div className="ingredient-panel-title">
          {renaming ? (
            <form className="ingredient-rename" onSubmit={e => { e.preventDefault(); rename(); }}>
              <input
                className="form-input"
                aria-label="Name"
                value={name}
                onChange={e => setName(e.target.value)}
                onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); setName(ingredient.name); setRenaming(false); setProblem(null); } }}
                autoFocus
              />
              <Button type="submit" variant="primary" size="sm" disabled={busy}>Save</Button>
              <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => { setName(ingredient.name); setRenaming(false); setProblem(null); }}>
                Cancel
              </Button>
            </form>
          ) : (
            <div className="ingredient-panel-name">
              <h2 className="page-title">{ingredient.name}</h2>
              <Button variant="secondary" size="sm" onClick={() => setRenaming(true)}>Rename</Button>
            </div>
          )}
          <div className="ingredient-panel-tags">
            {ingredient.stock_level === 0 ? <span className="tag tag--danger">Out</span>
              : isRunningLow(ingredient) ? <span className="tag tag--warm">Running low</span>
                : <span className="tag tag--ok">In your bar</span>}
            {ingredient.is_generic && ingredient.category && (
              <span className="tag tag--info">Stands for any {ingredient.category.name}</span>
            )}
            <span className="muted">{used === 0 ? 'Not in a recipe yet' : `In ${recipesLabel(used)}`}</span>
          </div>
        </div>
      </header>

      {problem && <p role="alert" className="form-error">{problem}</p>}

      <section className="card ingredient-panel-card" aria-labelledby="stock-heading">
        <h3 className="section-title" id="stock-heading">How much is left</h3>
        <StockPicker
          label={`How much ${ingredient.name} is left`}
          value={ingredient.stock_level}
          onChange={level => run(() => page.save(id, { stock_level: level }))}
        />
        <div className="ingredient-buy">
          {buyItem ? (
            <>
              <span className="tag tag--info">On your buy list</span>
              <Button variant="primary" size="sm" disabled={busy} onClick={bought}>Bought it</Button>
              <Button variant="ghost" size="sm" disabled={busy} onClick={() => run(() => page.setOnBuyList(id, false))}>
                Take off the list
              </Button>
            </>
          ) : (
            <>
              {isRunningLow(ingredient) && <span className="muted">{stockLabel(ingredient.stock_level)}. Time to restock?</span>}
              <Button variant="secondary" size="sm" disabled={busy} onClick={() => run(() => page.setOnBuyList(id, true))}>
                + Add to buy list
              </Button>
            </>
          )}
        </div>
      </section>

      <div className="ingredient-panel-grid">
        <section className="card ingredient-panel-card" aria-labelledby="category-heading">
          <h3 className="section-title" id="category-heading">Category</h3>
          <Select
            label="Category"
            value={categoryValue(ingredient.category?.id)}
            options={categoryOptions}
            onChange={v => run(() => page.save(id, { category_id: v ? Number(v) : null }))}
          />
          <Link to={{ pathname: '/ingredients/categories', search: page.listSearch }} className="ingredient-panel-more">
            Manage categories
          </Link>
        </section>

        <section className="card ingredient-panel-card" aria-labelledby="used-heading">
          <h3 className="section-title" id="used-heading">Used in</h3>
          {recipesError ? (
            <p role="alert" className="form-error">Couldn't load its recipes: {recipesError}</p>
          ) : !recipes ? (
            <p className="muted">Loading…</p>
          ) : recipes.length === 0 ? (
            <p className="muted">No recipes use it yet.</p>
          ) : (
            <ul className="ingredient-recipes">
              {recipes.map(r => (
                <li key={r.id}><Link to={`/recipes/${r.id}`} className="chip">{r.name}</Link></li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card ingredient-panel-card" aria-labelledby="color-heading">
        <h3 className="section-title" id="color-heading">Color</h3>
        <ColorPicker
          label={`Color of ${ingredient.name}`}
          none="Auto"
          noneColor={guessedColor(ingredient)}
          value={ingredient.color}
          onChange={color => run(() => page.save(id, { color }))}
        />
        <p className="muted">
          Colors the bottle, and the drinks it goes in. Auto goes by its name and category:{' '}
          {DRINK_COLOR_LABELS[guessedColor(ingredient)].toLowerCase()}.
        </p>
      </section>

      <div className="ingredient-panel-foot">
        <Button variant="ghost" size="sm" className="danger-text" disabled={busy} onClick={() => setConfirmDelete(true)}>
          Delete ingredient
        </Button>
      </div>

      {confirmDelete && (
        <ConfirmModal
          title={`Delete ${ingredient.name}?`}
          message={used > 0
            ? `It's in ${recipesLabel(used)}. Deleting it takes it out of ${used === 1 ? 'that recipe' : 'them'}. This can't be undone.`
            : "This can't be undone."}
          confirmLabel="Delete"
          danger
          onConfirm={remove}
          onCancel={() => setConfirmDelete(false)}
        />
      )}
    </div>
  );
}
