import { useEffect, useRef, useState } from 'react';
import type { Recipe } from '../../types/cocktails';
import RecipeForm from '../recipes/RecipeForm';
import ConfirmModal from '../ui/ConfirmModal';

interface Props {
  /** The recipe to edit, or null for a new one. */
  recipeId: number | null;
  onClose: () => void;
  onSaved: (recipe: Recipe) => void;
}

/** The recipe form in a drawer over the planner, so writing a recipe doesn't lose the menu. */
export default function RecipeSheet({ recipeId, onClose, onSaved }: Props) {
  const [dirty, setDirty] = useState(false);
  const [asking, setAsking] = useState(false);
  const box = useRef<HTMLElement>(null);

  // Focus goes into the drawer. The planner gives it back: by now it is inert, and has lost it.
  useEffect(() => {
    if (!box.current?.contains(document.activeElement)) box.current?.focus();
  }, []);

  const close = () => { if (dirty) setAsking(true); else onClose(); };

  // Escape closes it, unless something inside took the key first (a line being edited, a picker).
  useEffect(() => {
    if (asking) return;   // the question has its own Escape
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (dirty) setAsking(true); else onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [asking, dirty, onClose]);

  return (
    <>
      <div className="recipe-sheet-backdrop" onClick={close} />
      <aside className="recipe-sheet" role="dialog" aria-modal="true" aria-label={recipeId ? 'Edit recipe' : 'New recipe'} ref={box} tabIndex={-1}>
        <RecipeForm
          recipeId={recipeId}
          className="recipe-sheet-form"
          back={<button type="button" className="link-button recipe-sheet-back" onClick={close}>‹ Back to the menu</button>}
          hint={!recipeId && <p className="muted">Saving also adds it to this menu.</p>}
          onCancel={close}
          onSaved={onSaved}
          onDirtyChange={setDirty}
        />
      </aside>
      {asking && (
        <ConfirmModal
          title="Leave without saving?"
          message="What you've changed in this recipe will be lost."
          confirmLabel="Leave"
          cancelLabel="Keep editing"
          danger
          onConfirm={onClose}
          onCancel={() => setAsking(false)}
        />
      )}
    </>
  );
}
