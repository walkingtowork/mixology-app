import { useState } from 'react';
import { updateMenu } from '../../services/cocktailsApi';
import type { Menu } from '../../types/cocktails';
import Button from '../ui/Button';
import MenuNotes from './MenuNotes';

interface Props {
  menu: Menu;
  /** What's being typed, or null when not editing. The planner keeps it, so a phone's tabs don't lose it. */
  draft: string | null;
  onDraft: (draft: string | null) => void;
  onSaved: (notes: string) => void;
}

/** Free text guests see below the drinks: shown as they see it, with a button to edit it. */
export default function PlannerNotes({ menu, draft, onDraft: setDraft, onSaved }: Props) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (draft === null) {
    const written = Boolean(menu.notes.trim());
    return (
      <section className="planner-notes" aria-label="Notes for guests">
        <div className="planner-notes-head">
          <div>
            <h2 className="planner-notes-title">Notes for guests</h2>
            {!written && <p className="muted">Neat pours, zero-proof, anything they ask you for</p>}
          </div>
          <button type="button" className="link-button" onClick={() => { setError(null); setDraft(menu.notes); }}>
            {written ? 'Edit notes' : '+ Add notes'}
          </button>
        </div>
        <MenuNotes notes={menu.notes} />
      </section>
    );
  }

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      onSaved((await updateMenu(menu.id, { notes: draft })).notes);
      setDraft(null);
    } catch {
      setError("The notes didn't save. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="planner-notes" aria-label="Notes for guests">
      <label htmlFor="menu-notes" className="planner-notes-title">Notes for guests</label>
      <p className="muted" id="menu-notes-help">
        Shown below the drinks. Start a line with <code>#</code> for a header and <code>-</code> for
        a bullet. A blank line starts a new paragraph.
      </p>
      <textarea
        id="menu-notes"
        className="form-input"
        rows={7}
        value={draft}
        onChange={e => setDraft(e.target.value)}
        aria-describedby="menu-notes-help"
        placeholder={'# Neat pours\n- Hibiki Harmony\n- Choya Umeshu\n\nAsk about zero-proof versions of any drink.'}
        autoFocus
      />
      {error && <p role="alert" className="form-error">{error}</p>}
      <div className="planner-notes-actions">
        <Button variant="primary" onClick={save} disabled={saving || draft === menu.notes}>{saving ? 'Saving…' : 'Save notes'}</Button>
        <Button onClick={() => setDraft(null)} disabled={saving}>Cancel</Button>
      </div>
      <MenuNotes notes={draft} />
    </section>
  );
}
