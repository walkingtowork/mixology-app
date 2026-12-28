import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createCategory, deleteCategory, updateCategory } from '../../services/cocktailsApi';
import type { IngredientCategory } from '../../types/cocktails';
import Button from '../ui/Button';
import ConfirmModal from '../ui/ConfirmModal';
import LoadingSpinner from '../ui/LoadingSpinner';
import { countByCategory, readFilters, sortedCategories, writeFilters } from './ingredients';
import { useIngredientsPage } from './ingredientsContext';

const reason = (err: unknown, fallback: string) => (err instanceof Error ? err.message : fallback);

/** /ingredients/categories: add, rename and delete the shelves ingredients sit on. */
export default function CategoryManager() {
  const page = useIngredientsPage();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [withGeneric, setWithGeneric] = useState(true);
  const [adding, setAdding] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<IngredientCategory | null>(null);

  if (!page.ingredients) return <LoadingSpinner label="Loading categories…" />;
  const perCategory = countByCategory(page.ingredients);
  const categories = sortedCategories(page.categories);
  const trimmed = name.trim();

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trimmed || adding) return;
    setAdding(true);
    setProblem(null);
    try {
      await createCategory({ name: trimmed, notes: '' }, withGeneric);
      await page.reload();
      setName('');
    } catch (err) {
      setProblem(reason(err, "Couldn't add the category"));
    } finally {
      setAdding(false);
    }
  };

  const remove = async (category: IngredientCategory) => {
    setDeleting(null);
    setProblem(null);
    try {
      await deleteCategory(category.id);
      await page.reload();
      // A list filtered to the deleted category would show nothing, under a filter that's gone.
      const filters = readFilters(new URLSearchParams(page.listSearch));
      if (filters.category === category.id) {
        const query = writeFilters({ ...filters, category: null }).toString();
        navigate({ pathname: '/ingredients/categories', search: query ? `?${query}` : '' }, { replace: true });
      }
    } catch (err) {
      setProblem(reason(err, `Couldn't delete ${category.name}`));
    }
  };

  // "Show" filters the list or table to one category, keeping everything else as it was.
  const showSearch = (id: number) => {
    const query = writeFilters({ ...readFilters(new URLSearchParams(page.listSearch)), category: id }).toString();
    return query ? `?${query}` : '';
  };

  const count = (c: IngredientCategory) => perCategory.get(c.id) ?? 0;

  return (
    <div className="ingredient-panel">
      {page.phone && <Link to={page.closeTo} state={{ backToList: true }} className="back-link">‹ Ingredients</Link>}
      <h2 className="page-title">Categories <span className="library-count">{categories.length}</span></h2>
      {problem && <p role="alert" className="form-error">{problem}</p>}

      <form className="card ingredient-panel-card" onSubmit={add} aria-label="New category">
        <div className="field">
          <label className="form-label" htmlFor="new-category-name">New category</label>
          <span className="category-add">
            <input
              id="new-category-name"
              className="form-input"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Amari"
              autoComplete="off"
            />
            <Button type="submit" variant="primary" disabled={!trimmed || adding}>{adding ? 'Adding…' : 'Add'}</Button>
          </span>
        </div>
        <label className="category-generic">
          <input type="checkbox" checked={withGeneric} onChange={e => setWithGeneric(e.target.checked)} />
          <span>
            {trimmed
              ? `Also add “${trimmed}” as an ingredient, for recipes that take any ${trimmed}`
              : 'Also add the category as an ingredient of its own, for recipes that take any of that kind'}
          </span>
        </label>
      </form>

      {categories.length === 0 ? (
        <p className="muted">No categories yet. Add one above, then give ingredients a category from the list or the table.</p>
      ) : (
        <ul className="category-rows">
          {categories.map(c => (
            <li key={c.id} className="card card--sm category-row">
              {editing === c.id ? (
                <CategoryEdit
                  category={c}
                  onDone={async (saved) => {
                    if (saved) await page.reload();
                    setEditing(null);
                  }}
                />
              ) : (
                <>
                  <span className="category-row-text">
                    <span className="category-row-name">{c.name}</span>
                    <span className="muted">
                      {count(c)} {count(c) === 1 ? 'ingredient' : 'ingredients'}{c.notes ? ` · ${c.notes}` : ''}
                    </span>
                  </span>
                  <span className="category-row-actions">
                    <Link
                      to={{ pathname: '/ingredients', search: showSearch(c.id) }}
                      state={{ backToList: true }}
                      className="btn btn-ghost btn-sm"
                      aria-label={`Show ${c.name}`}
                    >
                      Show
                    </Link>
                    <Button variant="secondary" size="sm" aria-label={`Rename ${c.name}`} onClick={() => setEditing(c.id)}>Rename</Button>
                    <Button variant="ghost" size="sm" className="danger-text" aria-label={`Delete ${c.name}`} onClick={() => setDeleting(c)}>
                      Delete
                    </Button>
                  </span>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      {deleting && (
        <ConfirmModal
          title={`Delete ${deleting.name}?`}
          message={count(deleting) > 0
            ? `Its ${count(deleting)} ${count(deleting) === 1 ? 'ingredient stays' : 'ingredients stay'} in your bar, with no category. Recipes don't change.`
            : 'Nothing is in it. Recipes don\'t change.'}
          confirmLabel="Delete"
          danger
          onConfirm={() => remove(deleting)}
          onCancel={() => setDeleting(null)}
        />
      )}
    </div>
  );
}

/** Renaming a category, with its notes. Saving renames its "any …" ingredient too (the server does). */
function CategoryEdit({ category, onDone }: { category: IngredientCategory; onDone: (saved: boolean) => void }) {
  const [name, setName] = useState(category.name);
  const [notes, setNotes] = useState(category.notes ?? '');
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    try {
      await updateCategory(category.id, { name: name.trim(), notes });
      onDone(true);
    } catch (err) {
      setProblem(reason(err, "Couldn't rename it"));
      setSaving(false);
    }
  };

  return (
    <form
      className="category-edit"
      onSubmit={save}
      aria-label={`Rename ${category.name}`}
      onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); onDone(false); } }}
    >
      {problem && <p role="alert" className="form-error">{problem}</p>}
      <label className="field">
        <span className="form-label">Name</span>
        <input className="form-input" value={name} onChange={e => setName(e.target.value)} autoFocus autoComplete="off" />
      </label>
      <label className="field">
        <span className="form-label">Notes</span>
        <input className="form-input" value={notes} onChange={e => setNotes(e.target.value)} autoComplete="off" />
      </label>
      <span className="category-edit-actions">
        <Button type="submit" variant="primary" size="sm" disabled={!name.trim() || saving}>{saving ? 'Saving…' : 'Save'}</Button>
        <Button type="button" variant="ghost" size="sm" disabled={saving} onClick={() => onDone(false)}>Cancel</Button>
      </span>
    </form>
  );
}
