import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { updateMenu } from '../../services/cocktailsApi';
import type { Menu } from '../../types/cocktails';
import Button from '../ui/Button';
import { drinkCount } from './planner';

interface Props {
  menu: Menu;
  goingLive: boolean;
  onGoLive: () => void;
  onRenamed: (name: string) => void;
  onDelete: () => void;
}

/** The menu's name, whether guests can order from it, and its links. "Edit" renames or deletes it. */
export default function PlannerHeader({ menu, goingLive, onGoLive, onRenamed, onDelete }: Props) {
  const [editing, setEditing] = useState(false);
  const [edited, setEdited] = useState(false);   // the pencil takes the focus back after an edit
  const status = (
    <p className="planner-status">
      <LiveTag menu={menu} />
      <span className="muted">{drinkCount(menu.items.length)}</span>
    </p>
  );

  return (
    <header className="planner-head">
      <Link to="/menus" className="back-link">‹ All menus</Link>
      {editing ? (
        <>
          <EditMenu
            menu={menu}
            onDone={name => { if (name) onRenamed(name); setEditing(false); setEdited(true); }}
            onDelete={onDelete}
          />
          {status}
        </>
      ) : (
        <div className="planner-title-row">
          <div className="planner-name">
            <div className="planner-title">
              <h1 className="page-title">{menu.name}</h1>
              <button type="button" className="planner-pencil" autoFocus={edited} onClick={() => setEditing(true)} aria-label="Edit menu" title="Rename or delete this menu">
                <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12.5 4.5L15.5 7.5M4 16L5 12L13.5 3.5Q14.5 2.5 15.5 3.5L16.5 4.5Q17.5 5.5 16.5 6.5L8 15Z" />
                </svg>
              </button>
            </div>
            {status}
          </div>
          <div className="planner-actions">
            <a href={`/share/${menu.share_token}`} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">
              Guest view <span aria-hidden="true">↗</span><span className="visually-hidden">(opens in a new tab)</span>
            </a>
            <Link to={`/menus/${menu.id}/stats`} className="btn btn-secondary">Stats</Link>
            {!menu.is_active && (
              <Button variant="primary" disabled={goingLive} onClick={onGoLive}>
                {goingLive ? 'Going live…' : 'Go live'}
              </Button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

export function LiveTag({ menu }: { menu: Pick<Menu, 'is_active'> }) {
  return menu.is_active
    ? <span className="tag tag--ok"><span className="live-dot" aria-hidden="true" />Live for guests</span>
    : <span className="tag tag--plain">Not live</span>;
}

function EditMenu({ menu, onDone, onDelete }: { menu: Menu; onDone: (name: string | null) => void; onDelete: () => void }) {
  const [name, setName] = useState(menu.name);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const next = name.trim();
    if (!next) { setError('Give the menu a name.'); return; }
    if (next === menu.name) { onDone(null); return; }
    setSaving(true);
    setError(null);
    try {
      onDone((await updateMenu(menu.id, { name: next })).name);
    } catch {
      setError("The name didn't save. Try again.");
      setSaving(false);
    }
  };

  return (
    <form className="planner-edit" onSubmit={save} noValidate>
      <label className="visually-hidden" htmlFor="menu-name">Menu name</label>
      <input
        id="menu-name"
        className="form-input planner-name-input"
        value={name}
        maxLength={200}
        onChange={e => setName(e.target.value)}
        onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); onDone(null); } }}
        aria-invalid={error ? true : undefined}
        autoComplete="off"
        autoFocus
      />
      <div className="planner-edit-actions">
        <Button type="submit" variant="primary" disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
        <Button type="button" onClick={() => onDone(null)}>Cancel</Button>
        <Button type="button" variant="ghost" className="danger-text" onClick={onDelete}>Delete menu</Button>
      </div>
      {error && <p role="alert" className="form-error">{error}</p>}
    </form>
  );
}
