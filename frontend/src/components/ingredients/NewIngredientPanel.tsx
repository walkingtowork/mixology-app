import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createIngredient } from '../../services/cocktailsApi';
import type { StockLevel } from '../../types/cocktails';
import Button from '../ui/Button';
import Select from '../ui/Select';
import StockPicker from './StockPicker';
import { categoryValue, sortedCategories } from './ingredients';
import { useIngredientsPage } from './ingredientsContext';

/** "+ Add ingredient": a name, a category and how much there is. Opens the new one after. */
export default function NewIngredientPanel() {
  const page = useIngredientsPage();
  const navigate = useNavigate();
  // Adding while the list shows one category puts the new ingredient in it.
  const filtered = new URLSearchParams(page.listSearch).get('cat');
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState(filtered && /^\d+$/.test(filtered) ? filtered : '');
  const [stock, setStock] = useState<StockLevel>(100);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || saving) { if (!trimmed) setProblem('Give it a name.'); return; }
    setSaving(true);
    setProblem(null);
    try {
      const created = await createIngredient(trimmed, { category_id: categoryId ? Number(categoryId) : null, stock_level: stock });
      page.onCreated(created);
      navigate({ pathname: `/ingredients/${created.id}`, search: page.listSearch }, { replace: true });
    } catch (err) {
      setProblem(err instanceof Error ? err.message : "Couldn't add it");
      setSaving(false);
    }
  };

  const categoryOptions = [
    { value: '', label: 'No category' },
    ...sortedCategories(page.categories).map(c => ({ value: String(c.id), label: c.name })),
  ];

  return (
    <form className="ingredient-panel" onSubmit={submit} noValidate>
      {page.phone && <Link to={page.closeTo} state={{ backToList: true }} className="back-link">‹ Ingredients</Link>}
      <h2 className="page-title">New ingredient</h2>
      {problem && <p role="alert" className="form-error">{problem}</p>}

      <div className="card ingredient-panel-card">
        <label className="field">
          <span className="form-label">Name</span>
          <input className="form-input" value={name} onChange={e => setName(e.target.value)} autoFocus autoComplete="off" />
        </label>
        <div className="field">
          <span className="form-label">Category</span>
          <Select label="Category" value={categoryValue(Number(categoryId))} options={categoryOptions} onChange={setCategoryId} />
        </div>
        <div className="field">
          <span className="form-label">How much is there?</span>
          <StockPicker label="How much is there" value={stock} onChange={setStock} />
        </div>
      </div>

      <div className="ingredient-panel-foot">
        <Button type="submit" variant="primary" disabled={saving}>{saving ? 'Adding…' : 'Add ingredient'}</Button>
        <Link to={page.closeTo} state={{ backToList: true }} className="btn btn-ghost">Cancel</Link>
      </div>
    </form>
  );
}
