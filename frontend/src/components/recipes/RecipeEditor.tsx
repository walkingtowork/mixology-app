import { useEffect, useState } from 'react';
import type { FormEvent, KeyboardEvent, ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { fetchIngredients, fetchRecipe } from '../../services/cocktailsApi';
import type { Ingredient } from '../../types/cocktails';
import Button from '../ui/Button';
import GlassPicker from '../ui/GlassPicker';
import LoadingSpinner from '../ui/LoadingSpinner';
import IngredientLines from './IngredientLines';
import { fold } from '../../utils/letters';
import { formatAmount } from './library';
import { newLine, resolveLines, writeLine, type Line } from './lineReader';
import { EMPTY_FIELDS, IMPORT_TEXT_KEY, repeatedIngredient, repeatedMessage, saveRecipe, type ReadyLine, type RecipeDraft, type RecipeFields } from './recipeDraft';
import './RecipeEditor.css';

/** A snapshot of everything editable, to tell whether anything has changed. */
const snapshot = (f: RecipeFields, lines: Line[]) =>
  JSON.stringify([f, lines.filter(l => l.text.trim()).map(l => [l.text, l.pinnedId])]);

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

/**
 * /recipes/new and /recipes/:id/edit. Ingredients are typed measure first, one per line
 * (IngredientLines). New ingredients typed there are created when the recipe is saved.
 */
export default function RecipeEditor() {
  const { id } = useParams<{ id?: string }>();
  const recipeId = id ? Number(id) : null;
  const navigate = useNavigate();
  const location = useLocation();
  const { search } = location;
  // A recipe read from a paste ("Edit before saving" on the import page), for a new recipe only.
  // Read once: the address keeps it, so a reload reopens the same draft.
  const [draft] = useState(() => (recipeId ? undefined : (location.state as { draft?: RecipeDraft } | null)?.draft));

  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [fields, setFields] = useState<RecipeFields>(EMPTY_FIELDS);
  const [lines, setLines] = useState<Line[]>(() => [newLine()]);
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
          const l = [...draft.lines.map(d => newLine(d.text, d.pinnedId)), newLine()];
          setFields(draft.fields);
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

  const set = <K extends keyof RecipeFields>(key: K, value: RecipeFields[K]) => setFields(f => ({ ...f, [key]: value }));

  /** Back to the recipe (or the list), with the library's filters and scroll. */
  const leave = (to: number | null) =>
    navigate({ pathname: to ? `/recipes/${to}` : '/recipes', search }, { state: { backToList: true } });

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
      return;
    }

    setSaving(true);
    setSubmitError(null);
    try {
      const saved = await saveRecipe(recipeId, fields, typedResolved as ReadyLine[], {
        newIngredient: name => draft?.newIngredients[fold(name)] ?? {},
        // Pinned to its line at once, so saving again after a failure doesn't create it twice.
        onCreated: (i, ingredient) => {
          const key = typed[i].key;
          setIngredients(bar => [...bar, ingredient].sort((a, b) => a.name.localeCompare(b.name)));
          setLines(cur => cur.map(l => (l.key === key ? { ...l, pinnedId: ingredient.id } : l)));
        },
      });
      if (draft) sessionStorage.removeItem(IMPORT_TEXT_KEY);   // the paste is a recipe now
      setOriginal(null);   // nothing unsaved now: no leave warning on the way out
      leave(saved.id);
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
      <div className="page page--narrow">
        <p role="alert" className="form-error">{loadError}</p>
        <Link to={{ pathname: '/recipes', search }}>← Recipes</Link>
      </div>
    );
  }
  if (original === null && !saving) return <LoadingSpinner label="Loading…" />;

  return (
    <form className="page editor" onSubmit={onSubmit} onKeyDown={onKeyDown} noValidate>
      <header className="editor-head">
        <div className="editor-head-text">
          {draft ? (
            <Link to={{ pathname: '/recipes/import', search }} className="back-link">‹ Back to what you pasted</Link>
          ) : (
            <Link to={{ pathname: recipeId ? `/recipes/${recipeId}` : '/recipes', search }} state={{ backToList: true }} className="back-link">
              ‹ {recipeId ? 'Back to the recipe' : 'Recipes'}
            </Link>
          )}
          <h1 className="page-title">{recipeId ? 'Edit recipe' : 'New recipe'}</h1>
          {!recipeId && !draft && (
            <p className="muted">
              Found one online? <Link to={{ pathname: '/recipes/import', search }}>Paste it in</Link> instead of typing it.
            </p>
          )}
        </div>
        <div className="editor-actions">
          <Button type="button" variant="secondary" onClick={() => leave(recipeId)}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={saving} title={`${isMac ? '⌘' : 'Ctrl'}+Enter`}>
            {saving ? 'Saving…' : 'Save recipe'}
            <kbd className="editor-kbd" aria-hidden="true">{isMac ? '⌘↵' : 'Ctrl ↵'}</kbd>
          </Button>
        </div>
      </header>

      {submitError && <p role="alert" className="form-error">{submitError}</p>}

      <section className="card editor-basics" aria-label="Name and glass">
        <div className="editor-basics-fields">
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
          <Field label="Garnish" htmlFor="recipe-garnish">
            <input id="recipe-garnish" className="form-input" value={fields.garnish} onChange={e => set('garnish', e.target.value)} autoComplete="off" />
          </Field>
        </div>
        <div className="editor-glass">
          <span className="form-label" aria-hidden="true">Glass</span>
          <GlassPicker label="Glass" value={fields.glass} onChange={g => set('glass', g)} />
        </div>
      </section>

      <div className="editor-grid">
        <section className="card" aria-labelledby="editor-ingredients">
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
          />
          {linesError && <p role="alert" className="form-error">{linesError}</p>}
        </section>

        <section className="card editor-more" aria-label="Notes and source">
          <Field label="Method and notes" htmlFor="recipe-notes">
            <textarea id="recipe-notes" className="form-input" rows={5} value={fields.notes} onChange={e => set('notes', e.target.value)} placeholder="Shake hard, double strain…" />
          </Field>
          <Field label="Description for guests" htmlFor="recipe-description">
            <textarea id="recipe-description" className="form-input" rows={2} value={fields.description} onChange={e => set('description', e.target.value)} placeholder="Shown on your menus" />
          </Field>
          <Field label="Source" htmlFor="recipe-source">
            <input id="recipe-source" type="url" className="form-input" value={fields.sourceUrl} onChange={e => set('sourceUrl', e.target.value)} placeholder="https://…" autoComplete="off" />
          </Field>
        </section>
      </div>
    </form>
  );
}
