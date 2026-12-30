import { useEffect, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent, ReactNode } from 'react';
import { fetchIngredients, fetchRecipe } from '../../services/cocktailsApi';
import { PHONE_QUERY, useMediaQuery } from '../../hooks/useMediaQuery';
import { DRINK_COLOR_LABELS, GLASS_LABELS, GLASSES, type Ingredient, type Recipe } from '../../types/cocktails';
import { drinkVar, mixedColor } from '../../utils/drinkColors';
import { autoGlass } from '../../utils/drinkGlass';
import Button from '../ui/Button';
import ColorPicker from '../ui/ColorPicker';
import GlassIcon from '../ui/GlassIcon';
import GlassPicker from '../ui/GlassPicker';
import LoadingSpinner from '../ui/LoadingSpinner';
import IngredientLines from './IngredientLines';
import { fold } from '../../utils/letters';
import { formatAmount } from './library';
import { newLine, noteLine, resolveLines, writeLine, type Line } from './lineReader';
import { EMPTY_FIELDS, measured, repeatedIngredient, repeatedMessage, saveRecipe, type ReadyLine, type RecipeDraft, type RecipeFields } from './recipeDraft';
import './RecipeEditor.css';

/** A snapshot of everything editable, to tell whether anything has changed. */
const snapshot = (f: RecipeFields, lines: Line[]) =>
  JSON.stringify([f, lines.filter(l => l.text.trim()).map(l => [l.text, l.pinnedId])]);

/** What a phone folds away: everything after the ingredients. */
const hasDetails = (f: RecipeFields) => [f.garnish, f.notes, f.glass, f.color, f.description, f.sourceUrl].some(Boolean);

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
 * The recipe form: the /recipes pages and the menu planner's drawer. Ingredients are typed
 * measure first, one per line (IngredientLines). New ingredients typed there are created when
 * the recipe is saved.
 */
export default function RecipeForm({ recipeId, draft, className = '', back, backOnError = back, hint, onCancel, onSaved, onDirtyChange }: Props) {
  const phone = useMediaQuery(PHONE_QUERY);
  const linesBox = useRef<HTMLElement>(null);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [fields, setFields] = useState<RecipeFields>(EMPTY_FIELDS);
  const [lines, setLines] = useState<Line[]>(() => [newLine()]);
  const [showDetails, setShowDetails] = useState(false);   // on a phone; always shown otherwise
  const [original, setOriginal] = useState<string | null>(null);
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
          setShowDetails(hasDetails(draft.fields));
          setLines(l);
          // Lines the import couldn't read in full show what's wrong straight away.
          setShown(new Set(l.filter(x => x.text.trim()).map(x => x.key)));
          // Compared with an empty recipe: nothing from the paste is saved yet.
          setOriginal(snapshot(EMPTY_FIELDS, []));
          return;
        }
        const f: RecipeFields = recipe ? {
          name: recipe.name,
          garnish: recipe.garnish ?? '',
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
        setShowDetails(hasDetails(f));   // never hides what the recipe already has
        setLines(l);
        setOriginal(snapshot(f, l));
      })
      .catch(err => { if (!ignore) setLoadError(err instanceof Error ? err.message : 'Failed to load'); });
    return () => { ignore = true; };
  }, [recipeId, draft]);

  const dirty = original !== null && snapshot(fields, lines) !== original;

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
  const autoColor = mixedColor(poured);
  const glassGuess = autoGlass({ name: fields.name, notes: fields.notes, ingredients: poured });
  const failed = submitError && <p role="alert" className="form-error">{submitError}</p>;

  const name = (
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
  );
  const garnish = (
    <Field label="Garnish" htmlFor="recipe-garnish">
      <input id="recipe-garnish" className="form-input" value={fields.garnish} onChange={e => set('garnish', e.target.value)} autoComplete="off" />
    </Field>
  );
  const glass = (
    <div className="editor-glass">
      <span className="form-label" aria-hidden="true">Glass</span>
      <GlassPicker
        label="Glass" options={GLASSES} value={fields.glass} onChange={g => set('glass', g)} color={fields.color || autoColor}
        none={{ label: 'Auto', art: <GlassIcon glass={glassGuess} size={40} tooltip={false} liquid={drinkVar(fields.color || autoColor)} /> }}
      />
      <p className="editor-hint">Auto goes by the name, method and ingredients: {GLASS_LABELS[glassGuess]}.</p>
    </div>
  );
  const color = (
    <div className="editor-color">
      <span className="form-label" aria-hidden="true">Color</span>
      <ColorPicker label="Color" none="Auto" noneColor={autoColor} value={fields.color} onChange={c => set('color', c)} />
      <p className="editor-hint">
        {autoColor
          ? `Auto goes by the ingredients: ${DRINK_COLOR_LABELS[autoColor].toLowerCase()}.`
          : 'Auto goes by the ingredients, once there are some.'}
      </p>
    </div>
  );
  const ingredientLines = (
    <section className="card editor-ingredients" aria-labelledby="editor-ingredients" ref={linesBox}>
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
        onNotes={update => {
          const notes = update(fields.notes);
          if (notes === fields.notes) return;
          set('notes', notes);
          setShowDetails(true);   // so a phone shows where the words went
        }}
      />
      {linesError && <p role="alert" className="form-error">{linesError}</p>}
    </section>
  );
  const method = (
    <Field label="Method and notes" htmlFor="recipe-notes">
      <textarea id="recipe-notes" className="form-input" rows={5} value={fields.notes} onChange={e => set('notes', e.target.value)} placeholder="Shake hard, double strain…" />
    </Field>
  );
  const description = (
    <Field label="Description for guests" htmlFor="recipe-description">
      <textarea id="recipe-description" className="form-input" rows={2} value={fields.description} onChange={e => set('description', e.target.value)} placeholder="Shown on your menus" />
    </Field>
  );
  const source = (
    <Field label="Source" htmlFor="recipe-source">
      <input id="recipe-source" type="url" className="form-input" value={fields.sourceUrl} onChange={e => set('sourceUrl', e.target.value)} placeholder="https://…" autoComplete="off" />
    </Field>
  );

  const title = <h1 className="page-title">{recipeId ? 'Edit recipe' : 'New recipe'}</h1>;

  // On a phone a recipe is jotted down in a hurry: what matters first comes first, and Save is
  // where you finish.
  if (phone) {
    return (
      <form className={`${className} editor`} onSubmit={onSubmit} onKeyDown={onKeyDown} noValidate>
        <header className="editor-head-text">
          {back}
          <div className="editor-title-row">
            {title}
            <Button type="button" variant="secondary" size="sm" onClick={onCancel}>Cancel</Button>
          </div>
          {hint}
        </header>
        <div className="card">{name}</div>
        {ingredientLines}
        <section className="card editor-details" aria-label="More details">
          <button type="button" className="editor-details-toggle" aria-expanded={showDetails} onClick={() => setShowDetails(s => !s)}>
            <span>
              <span className="section-title">More details</span>
              {!showDetails && <span className="muted">Garnish, method, glass, color, description, source</span>}
            </span>
            <span className="editor-details-show">{showDetails ? 'Hide' : 'Show'}</span>
          </button>
          {showDetails && (
            <div className="editor-more">
              {garnish}
              {method}
              {glass}
              {color}
              {description}
              {source}
            </div>
          )}
        </section>
        {failed}
        {saveButton}
      </form>
    );
  }

  return (
    <form className={`${className} editor`} onSubmit={onSubmit} onKeyDown={onKeyDown} noValidate>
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

      {failed}

      <section className="card editor-basics" aria-label="Name, glass and color">
        <div className="editor-basics-fields">
          {name}
          {garnish}
        </div>
        {glass}
        {color}
      </section>

      <div className="editor-grid">
        {ingredientLines}
        <section className="card editor-more" aria-label="Notes and source">
          {method}
          {description}
          {source}
        </section>
      </div>
    </form>
  );
}
