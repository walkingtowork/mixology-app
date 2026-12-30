import { useEffect, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent, ReactNode } from 'react';
import { fetchIngredients, fetchRecipe } from '../../services/cocktailsApi';
import { PHONE_QUERY, useMediaQuery } from '../../hooks/useMediaQuery';
import type { Ingredient, Recipe } from '../../types/cocktails';
import Button from '../ui/Button';
import LoadingSpinner from '../ui/LoadingSpinner';
import DrinkPreview from './DrinkPreview';
import GarnishField from './GarnishField';
import IngredientLines from './IngredientLines';
import LeaveGuard from './LeaveGuard';
import { fold } from '../../utils/letters';
import { formatAmount } from './library';
import { newLine, noteLine, resolveLines, writeLine, type Line } from './lineReader';
import { EMPTY_FIELDS, measured, repeatedIngredient, repeatedMessage, saveRecipe, type ReadyLine, type RecipeDraft, type RecipeFields } from './recipeDraft';
import './RecipeEditor.css';

/** A snapshot of everything editable, to tell whether anything has changed. */
const snapshot = (f: RecipeFields, lines: Line[]) =>
  JSON.stringify([f, lines.filter(l => l.text.trim()).map(l => [l.text, l.pinnedId])]);

/** Whether the recipe has any of what "More" folds away. */
const hasMore = (f: RecipeFields) => Boolean(f.description || f.sourceUrl);

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

/** A labelled field, styled with the shared .form-label and .form-input classes. */
function Field({ label, htmlFor, error, children }: { label: string; htmlFor: string; error?: string | null; children: ReactNode }) {
  return (
    <div className="field">
      <label className="form-label" htmlFor={htmlFor}>{label}</label>
      {children}
      {error && <span className="field-error">{error}</span>}
    </div>
  );
}

interface Props {
  /** The recipe to edit, or null for a new one. */
  recipeId: number | null;
  /** A recipe read from a paste, to finish. Keep the same object between renders. */
  draft?: RecipeDraft;
  className?: string;
  /** Above the title: a way back. */
  back?: ReactNode;
  /** The way out when the recipe can't be loaded; `back` if left out. */
  backOnError?: ReactNode;
  /** Under the title. */
  hint?: ReactNode;
  onCancel: () => void;
  /** The recipe is saved. Must not reject: saving again would make a second copy. */
  onSaved: (recipe: Recipe) => void;
  /** Whether there is something to lose, for a caller that can close the form itself. */
  onDirtyChange?: (dirty: boolean) => void;
}

/**
 * The recipe form: the /recipes pages and the menu planner's drawer. You write on the left and the
 * drink takes shape on the right (DrinkPreview), or above when it's narrow. Ingredients are typed
 * measure first, one per line (IngredientLines). New ingredients typed there are created when
 * the recipe is saved.
 */
export default function RecipeForm({ recipeId, draft, className = '', back, backOnError = back, hint, onCancel, onSaved, onDirtyChange }: Props) {
  const phone = useMediaQuery(PHONE_QUERY);
  const linesBox = useRef<HTMLElement>(null);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [fields, setFields] = useState<RecipeFields>(EMPTY_FIELDS);
  const [lines, setLines] = useState<Line[]>(() => [newLine()]);
  const [showMore, setShowMore] = useState(false);
  const [original, setOriginal] = useState<string | null>(null);
  /** The paste as it opened here, while the import page still has it to go back to. */
  const [pasted, setPasted] = useState<string | null>(null);
  const savedNow = useRef(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [linesError, setLinesError] = useState<string | null>(null);
  const [shown, setShown] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    Promise.all([fetchIngredients(), recipeId ? fetchRecipe(recipeId) : Promise.resolve(null)])
      .then(([bar, recipe]) => {
        if (ignore) return;
        setIngredients(bar);
        if (draft) {
          const l = [...draft.lines.map(d => newLine(d.text, d.pinnedId, d)), newLine()];
          setFields(draft.fields);
          setShowMore(hasMore(draft.fields));
          setLines(l);
          // Lines the import couldn't read in full show what's wrong straight away.
          setShown(new Set(l.filter(x => x.text.trim()).map(x => x.key)));
          // Compared with an empty recipe: nothing from the paste is saved yet.
          setOriginal(snapshot(EMPTY_FIELDS, []));
          setPasted(snapshot(draft.fields, l));
          return;
        }
        const f: RecipeFields = recipe ? {
          name: recipe.name,
          garnish: recipe.garnish ?? '',
          garnishArt: recipe.garnish_art ?? '',
          glass: recipe.glass ?? '',
          color: recipe.color ?? '',
          description: recipe.description ?? '',
          notes: recipe.notes ?? '',
          sourceUrl: recipe.source_url ?? '',
        } : EMPTY_FIELDS;
        const l = [
          ...(recipe?.ingredients ?? []).map(ri =>
            newLine(writeLine(Number(ri.amount), ri.unit, ri.ingredient.name, formatAmount), ri.ingredient.id)),
          newLine(),
        ];
        setFields(f);
        setShowMore(hasMore(f));   // never hides what the recipe already has
        setLines(l);
        setOriginal(snapshot(f, l));
      })
      .catch(err => { if (!ignore) setLoadError(err instanceof Error ? err.message : 'Failed to load'); });
    return () => { ignore = true; };
  }, [recipeId, draft]);

  const now = snapshot(fields, lines);
  const dirty = original !== null && now !== original;

  // Closing the tab or reloading with unsaved changes asks first.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  useEffect(() => { onDirtyChange?.(dirty); }, [dirty, onDirtyChange]);

  const set = <K extends keyof RecipeFields>(key: K, value: RecipeFields[K]) => setFields(f => ({ ...f, [key]: value }));

  const save = async () => {
    if (saving) return;   // ⌘↵ again while a save is on its way
    const typed = lines.filter(l => l.text.trim());
    const resolved = resolveLines(lines, ingredients);
    const typedResolved = resolved.filter((_, i) => lines[i].text.trim());

    setNameError(fields.name.trim() ? null : 'Give the recipe a name.');
    setLinesError(typed.length ? null : 'Add at least one ingredient.');
    setShown(new Set(typed.map(l => l.key)));
    const firstBad = typedResolved.findIndex(r => r.error);
    // Two lines naming the same ingredient, or the same new one (it can only be created once).
    const twice = repeatedIngredient(typedResolved);
    if (twice) setLinesError(repeatedMessage(twice));
    if (!fields.name.trim() || !typed.length || firstBad >= 0 || twice) {
      if (!fields.name.trim()) document.getElementById('recipe-name')?.focus();
      // What's wrong is with the ingredients, which can be well above a phone's Save button.
      else linesBox.current?.scrollIntoView?.({ block: phone ? 'start' : 'nearest' });
      return;
    }

    // ⌘↵ saves from inside a line, before it has had the chance to add to the notes.
    const notes = typed.reduce((n, line, i) => noteLine(n, line, typedResolved[i]).notes, fields.notes);

    setSaving(true);
    setSubmitError(null);
    try {
      const saved = await saveRecipe(recipeId, { ...fields, notes }, typedResolved as ReadyLine[], {
        newIngredient: name => draft?.newIngredients[fold(name)] ?? {},
        // Pinned to its line at once, so saving again after a failure doesn't create it twice.
        onCreated: (i, ingredient) => {
          const key = typed[i].key;
          setIngredients(bar => [...bar, ingredient].sort((a, b) => a.name.localeCompare(b.name)));
          setLines(cur => cur.map(l => (l.key === key ? { ...l, pinnedId: ingredient.id } : l)));
        },
      });
      setOriginal(null);   // nothing unsaved now: no leave warning on the way out
      savedNow.current = true;
      onSaved(saved);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to save the recipe');
    } finally {
      setSaving(false);
    }
  };

  const onSubmit = (e: FormEvent) => { e.preventDefault(); void save(); };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); void save(); }
  };

  if (loadError) {
    return (
      <div className={`${className} editor`}>
        <p role="alert" className="form-error">{loadError}</p>
        {backOnError}
      </div>
    );
  }
  if (original === null && !saving) return <LoadingSpinner label="Loading…" />;

  const saveButton = (
    <Button type="submit" variant="primary" disabled={saving} title={`${isMac ? '⌘' : 'Ctrl'}+Enter`}>
      {saving ? 'Saving…' : 'Save recipe'}
      <kbd className="editor-kbd" aria-hidden="true">{isMac ? '⌘↵' : 'Ctrl ↵'}</kbd>
    </Button>
  );
  const poured = measured(resolveLines(lines, ingredients));
  const failed = submitError && <p role="alert" className="form-error">{submitError}</p>;

  const title = <h1 className="page-title">{recipeId ? 'Edit recipe' : 'New recipe'}</h1>;

  return (
    <>
      <LeaveGuard unsaved={dirty && now !== pasted} saved={savedNow} />
      <form className={`${className} editor`} onSubmit={onSubmit} onKeyDown={onKeyDown} noValidate>
        {phone ? (
          <header className="editor-head-text">
            {back}
            <div className="editor-title-row">
              {title}
              <Button type="button" variant="secondary" size="sm" onClick={onCancel}>Cancel</Button>
            </div>
            {hint}
          </header>
        ) : (
          <header className="editor-head">
            <div className="editor-head-text">
              {back}
              {title}
              {hint}
            </div>
            <div className="editor-actions">
              <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
              {saveButton}
            </div>
          </header>
        )}

        {!phone && failed}

        <div className="editor-body">
          <div className="editor-write">
            <div className="card editor-fields">
              <Field label="Name" htmlFor="recipe-name" error={nameError}>
                <input
                  id="recipe-name"
                  className="form-input editor-name"
                  value={fields.name}
                  onChange={e => set('name', e.target.value)}
                  autoComplete="off"
                  autoFocus={!recipeId}
                  aria-invalid={nameError ? true : undefined}
                />
              </Field>
              <section className="editor-ingredients" aria-labelledby="editor-ingredients" ref={linesBox}>
                <h2 id="editor-ingredients" className="section-title">Ingredients</h2>
                <p className="editor-hint">
                  One per line, the way recipes are written: <q>¾ oz lime juice</q>. Enter adds the next;
                  ↑↓ picks another match.
                </p>
                <IngredientLines
                  lines={lines}
                  ingredients={ingredients}
                  onChange={setLines}
                  shown={shown}
                  onShownChange={setShown}
                  onNotes={update => setFields(f => ({ ...f, notes: update(f.notes) }))}
                />
                {linesError && <p role="alert" className="form-error">{linesError}</p>}
              </section>
              <Field label="Method and notes" htmlFor="recipe-notes">
                <textarea id="recipe-notes" className="form-input editor-method" value={fields.notes} onChange={e => set('notes', e.target.value)} placeholder="Shake hard, double strain…" />
              </Field>
              <GarnishField fields={fields} poured={poured} onChange={change => setFields(f => ({ ...f, ...change }))} />
            </div>

            <section className="card editor-more" aria-label="More">
              <button type="button" className="editor-more-toggle" aria-expanded={showMore} onClick={() => setShowMore(s => !s)}>
                <span>
                  <span className="section-title">More</span>
                  {!showMore && <span className="muted">Description for guests, source</span>}
                </span>
                <span className="editor-more-show">{showMore ? 'Hide' : 'Show'}</span>
              </button>
              {showMore && (
                <div className="editor-fields">
                  <Field label="Description for guests" htmlFor="recipe-description">
                    <textarea id="recipe-description" className="form-input" rows={2} value={fields.description} onChange={e => set('description', e.target.value)} placeholder="Shown on your menus" />
                  </Field>
                  <Field label="Source" htmlFor="recipe-source">
                    <input id="recipe-source" type="url" className="form-input" value={fields.sourceUrl} onChange={e => set('sourceUrl', e.target.value)} placeholder="https://…" autoComplete="off" />
                  </Field>
                </div>
              )}
            </section>
          </div>

          <DrinkPreview
            fields={fields}
            poured={poured}
            onChange={look => setFields(f => ({ ...f, ...look }))}
          />
        </div>

        {/* On a phone, Save is where you finish. */}
        {phone && failed}
        {phone && saveButton}
      </form>
    </>
  );
}
