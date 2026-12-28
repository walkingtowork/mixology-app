import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createMenu } from '../../services/cocktailsApi';
import Button from '../ui/Button';
import './NewMenu.css';

/** /menus/new: a menu only needs a name; its drinks and look are chosen in the planner it opens. */
export default function NewMenu() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!name.trim()) { setError('Give the menu a name.'); return; }
    setSaving(true);
    setError(null);
    try {
      const menu = await createMenu(name.trim());
      navigate(`/menus/${menu.id}`, { replace: true });   // Back goes to the list, not this form
    } catch {
      setError("The menu wasn't created. Try again.");
      setSaving(false);
    }
  };

  return (
    <div className="page page--narrow new-menu">
      <Link to="/menus" className="back-link">‹ All menus</Link>
      <h1 className="page-title">New menu</h1>
      <form className="card new-menu-form" onSubmit={create} noValidate>
        <label className="field">
          <span className="form-label">Name</span>
          <input
            className="form-input"
            value={name}
            maxLength={200}
            onChange={e => setName(e.target.value)}
            placeholder="Summer Cocktail Party"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'new-menu-error' : undefined}
            autoComplete="off"
            autoFocus
          />
        </label>
        {error && <p role="alert" id="new-menu-error" className="form-error">{error}</p>}
        <p className="muted">Next you add the drinks and choose how it looks. Guests can’t order until you go live.</p>
        <Button type="submit" variant="primary" disabled={saving}>{saving ? 'Creating…' : 'Create menu'}</Button>
      </form>
    </div>
  );
}
