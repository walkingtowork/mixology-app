import { useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { fetchCategories, fetchIngredients } from '../../services/cocktailsApi';
import { GLASS_LABELS, type Ingredient, type IngredientCategory } from '../../types/cocktails';
import Button from '../ui/Button';
import GlassIcon from '../ui/GlassIcon';
import LoadingSpinner from '../ui/LoadingSpinner';
import Select from '../ui/Select';
import { drinkVar, mixedColor } from '../../utils/drinkColors';
import { drinkGlass } from '../../utils/drinkGlass';
import { fold } from '../../utils/letters';
import ImportSeveral from './ImportSeveral';
import { formatAmount, formatMeasure } from './library';
import { addNote, bottleNote, namesIngredient, newLine, optionName, resolveLines, writeLine, type LineOption } from './lineReader';
import { EMPTY_FIELDS, IMPORT_TEXT_KEY, measured, repeatedIngredient, repeatedMessage, saveRecipe, type ReadyLine, type RecipeDraft, type RecipeFields } from './recipeDraft';
import { readRecipes, type ReadIngredient } from './recipeReader';
import './RecipeImport.css';

const PLACEHOLDER = `Paper Plane
¾ oz bourbon
¾ oz Aperol
¾ oz Amaro Nonino
¾ oz lemon juice
Shake with ice and strain into a chilled coupe.`;

const optionKey = (o: LineOption) => (o.kind === 'ingredient' ? `i${o.ingredient.id}` : 'new');

/** A pasted ingredient line, with what it names in the bar. */
interface Row {
  read: ReadIngredient;
  options: LineOption[];
  chosen: LineOption | null;
  error: string | null;
}

/** How the preview tags a line: in the bar, a close match, or new. */
function rowTag(row: Row): { text: string; tone: string } {
  if (row.error || !row.chosen) return { text: 'Check this line', tone: 'danger' };
  if (row.chosen.kind === 'new') return { text: 'New ingredient', tone: 'warm' };
  if (namesIngredient(row.read.rest, row.chosen.ingredient)) return { text: 'In your bar', tone: 'ok' };
  return { text: `Matched “${row.chosen.ingredient.name}”`, tone: 'info' };
}

/** "Aperol", "Aperol and Amaro Nonino", "Aperol, Amaro Nonino and Yuzu". */
const listOf = (names: string[]) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;

/** "4 ingredients · 1 new · 1 to check" */
function summaryOf(rows: Row[], newCount: number): string {
  const check = rows.filter(r => r.error).length;
  return [
    `${rows.length} ingredient${rows.length === 1 ? '' : 's'}`,
    newCount ? `${newCount} new` : '',
    check ? `${check} to check` : '',
  ].filter(Boolean).join(' · ');
}

/**
 * /recipes/import: paste a recipe and see it read (design/redesign-spec.md, Paste to import).
 * Nothing is written until Save, or until the editor saves after "Edit before saving".
 * A paste with several recipes in it opens as cards to choose from instead (ImportSeveral).
 */
export default function RecipeImport() {
  const navigate = useNavigate();
  const { search } = useLocation();

  const [bar, setBar] = useState<Ingredient[] | null>(null);
  const [categories, setCategories] = useState<IngredientCategory[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [text, setText] = useState(() => sessionStorage.getItem(IMPORT_TEXT_KEY) ?? '');
  /** The name as typed over what was read; null keeps following the paste. */
  const [nameTyped, setNameTyped] = useState<string | null>(null);
  /** Which option each line uses, by the folded name as pasted, so it survives editing the paste. */
  const [choices, setChoices] = useState<Record<string, string>>({});
  /** A category for each new ingredient, by its folded name. */
  const [newCategories, setNewCategories] = useState<Record<string, number | null>>({});
  const [choosingCategories, setChoosingCategories] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    Promise.all([fetchIngredients(), fetchCategories()])
      .then(([ingredients, cats]) => { if (!ignore) { setBar(ingredients); setCategories(cats); } })
      .catch(err => { if (!ignore) setLoadError(err instanceof Error ? err.message : 'Failed to load your bar'); });
    return () => { ignore = true; };
  }, []);

  useEffect(() => {
    if (text) sessionStorage.setItem(IMPORT_TEXT_KEY, text);
    else sessionStorage.removeItem(IMPORT_TEXT_KEY);
  }, [text]);

  const drinks = useMemo(() => readRecipes(text), [text]);
  const several = drinks.length > 1;
  const read = drinks[0];
  /** The paste whose drinks are laid out to choose from. Kept while the paste is looked at again,
   *  so going back to unchanged text keeps what was ticked and fixed. */
  const [reviewed, setReviewed] = useState<string | null>(() => (several ? text : null));
  const [reviewing, setReviewing] = useState(several);
  const pasted = useRef(false);
  const review = (paste: string) => { setReviewed(paste); setReviewing(true); };
  const name = nameTyped ?? read.name;

  const rows: Row[] = useMemo(() => (bar ? resolveLines(read.ingredients.map(ing => newLine(ing.line)), bar).map((r, i) => {
    const ing = read.ingredients[i];
    const picked = choices[fold(ing.rest)];
    const chosen = r.options.find(o => optionKey(o) === picked) ?? r.chosen;
    return { read: ing, options: r.options, chosen, error: r.error };
  }) : []), [bar, read, choices]);

  const newNames = rows.flatMap(r => (r.chosen?.kind === 'new' && !r.error ? [r.chosen.name] : []));
  const twice = repeatedIngredient(rows);
  const poured = measured(rows.map(r => ({ ...r.read, chosen: r.chosen })));
  const color = mixedColor(poured);
  const bottles = rows.map(r => (r.error ? '' : bottleNote(r.chosen, r.read.rest)));
  const notes = addNote(bottles.filter(Boolean).join('\n'), read.notes);
  const glass = drinkGlass({ name, notes, glass: read.glass, ingredients: poured });
  const unreadable = rows.filter(r => r.error).length;

  const fields = (): RecipeFields => ({
    ...EMPTY_FIELDS,
    name: name.trim(),
    garnish: read.garnish,
    glass: read.glass ?? '',
    notes,
    sourceUrl: read.sourceUrl,
  });
  const newIngredient = (n: string) => ({ stock_level: 0 as const, category_id: newCategories[fold(n)] ?? null });

  const save = async () => {
    if (saving) return;
    if (!name.trim()) {
      setError('Give the recipe a name.');
      document.getElementById('import-name')?.focus();
      return;
    }
    if (unreadable) { setError('Some lines need fixing first. Choose “Edit before saving” to fix them.'); return; }
    if (twice) { setError(repeatedMessage(twice)); return; }
    setSaving(true);
    setError(null);
    try {
      const ready: ReadyLine[] = rows.map(r => ({ chosen: r.chosen!, amount: r.read.amount!, unit: r.read.unit! }));
      const saved = await saveRecipe(null, fields(), ready, {
        newIngredient,
        // In the bar from now on, so saving again after a failure finds it instead of re-creating it.
        onCreated: (_, ingredient) => setBar(b => [...(b ?? []), ingredient]),
      });
      sessionStorage.removeItem(IMPORT_TEXT_KEY);
      navigate({ pathname: `/recipes/${saved.id}`, search }, { state: { backToList: true } });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save the recipe');
    } finally {
      setSaving(false);
    }
  };

  const editFirst = () => {
    const draft: RecipeDraft = {
      fields: fields(),
      lines: rows.map((r, i) => (r.chosen && !r.error
        ? {
          text: writeLine(r.read.amount!, r.read.unit!, optionName(r.chosen), formatAmount),
          pinnedId: r.chosen.kind === 'ingredient' ? r.chosen.ingredient.id : null,
          from: { name: optionName(r.chosen), written: r.read.rest },
          note: bottles[i],
        }
        : { text: r.read.line, pinnedId: null })),
      newIngredients: Object.fromEntries(newNames.map(n => [fold(n), newIngredient(n)])),
    };
    navigate({ pathname: '/recipes/new', search }, { state: { draft } });
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && rows.length && !several) { e.preventDefault(); void save(); }
  };

  return (
    <div className="page import" onKeyDown={onKeyDown}>
      <header className="import-head">
        <Link to={{ pathname: '/recipes', search }} state={{ backToList: true }} className="back-link">‹ Recipes</Link>
        <h1 className="page-title">{reviewing ? 'New recipes' : 'New recipe'} from something you found</h1>
        <p className="muted">Paste one recipe or a whole list, and check it over. Nothing is saved until you say so.</p>
      </header>

      <nav className="import-tabs" aria-label="How to start">
        <span className="import-tab" aria-current="page">Paste text</span>
        <span className="import-tab import-tab--later" aria-disabled="true" title="Coming later">
          Paste a link <span className="tag tag--plain">later</span>
        </span>
        <Link className="import-tab" to={{ pathname: '/recipes/new', search }}>Start blank</Link>
      </nav>

      {reviewed !== null && bar && (
        <div hidden={!reviewing}>
          <ImportSeveral
            key={reviewed}
            paste={reviewed}
            bar={bar}
            onIngredient={ingredient => setBar(b => [...(b ?? []), ingredient])}
            onSaved={() => setText('')}
            onBack={() => setReviewing(false)}
            onMore={() => { setText(''); setReviewed(null); setReviewing(false); setNameTyped(null); setChoices({}); setNewCategories({}); }}
          />
        </div>
      )}
      {reviewing && !bar && (loadError
        ? <p role="alert" className="form-error">{loadError}</p>
        : <LoadingSpinner label="Loading your bar…" />)}

      {!reviewing && <div className="import-grid">
        <section className="card import-paste">
          <label className="form-label" htmlFor="import-text">What you pasted</label>
          <textarea
            id="import-text"
            className="form-input import-text"
            value={text}
            onPaste={() => { pasted.current = true; }}
            onChange={e => {
              setText(e.target.value);
              // A pasted list opens its drinks at once; one being typed waits for the button.
              if (pasted.current && readRecipes(e.target.value).length > 1) review(e.target.value);
              pasted.current = false;
              setError(null);
              // Cleared: the next paste is a new recipe, so forget choices made for this one.
              if (!e.target.value.trim()) { setNameTyped(null); setChoices({}); setNewCategories({}); }
            }}
            placeholder={PLACEHOLDER}
            spellCheck={false}
            autoFocus
          />
        </section>

        <section className="card import-read" aria-labelledby="import-read-title">
          <div className="import-read-head">
            <h2 id="import-read-title" className="section-title">How it reads</h2>
            {/* A short summary for screen readers to announce, rather than the whole preview. */}
            <p className="muted import-summary" role="status">{several ? `${drinks.length} drinks found` : rows.length ? summaryOf(rows, newNames.length) : ''}</p>
          </div>
          {loadError ? (
            <p role="alert" className="form-error">{loadError}</p>
          ) : !bar ? (
            <LoadingSpinner label="Loading your bar…" />
          ) : !text.trim() ? (
            <p className="muted">
              Paste a recipe on the left: its name, the ingredient lines (amount first, like
              “¾ oz lime juice”) and the method. It reads as you paste.
            </p>
          ) : several ? (
            <>
              <ul className="import-found">
                {drinks.map((d, i) => <li key={i}>{d.name || 'No name yet'}</li>)}
              </ul>
              <div className="import-actions">
                <Button type="button" variant="primary" onClick={() => review(text)}>Review {drinks.length} drinks</Button>
              </div>
            </>
          ) : !rows.length ? (
            <p className="muted">
              No ingredient lines found yet. Each one starts with an amount, like “¾ oz lime juice”
              or “2 dashes bitters”.
            </p>
          ) : (
            <>
              <div className="field">
                <label className="form-label" htmlFor="import-name">Name</label>
                <input
                  id="import-name"
                  className="form-input import-name"
                  value={name}
                  onChange={e => setNameTyped(e.target.value)}
                  placeholder="What's it called?"
                  autoComplete="off"
                />
              </div>

              <p className="import-meta">
                <GlassIcon glass={glass} size={28} tooltip={false} liquid={drinkVar(color)} />
                <span>{GLASS_LABELS[glass]} <span className="muted">({read.glassFrom ? `read from “${read.glassFrom}”` : 'picked automatically'})</span></span>
                {read.mixed && <span aria-hidden="true">·</span>}
                {read.mixed && <span>{read.mixed}</span>}
              </p>

              <ul className="import-rows">
                {rows.map((row, i) => {
                  const tag = rowTag(row);
                  return (
                    <li key={`${i}-${row.read.line}`} className="import-row">
                      <span className="import-amount">
                        {!row.error && row.read.amount !== null && (row.read.unit ? formatMeasure(row.read.amount, row.read.unit) : formatAmount(row.read.amount))}
                      </span>
                      <span className="import-name-cell">
                        {row.error || !row.chosen ? row.read.line : optionName(row.chosen)}
                        {row.error && <span className="import-row-error">{row.error}</span>}
                      </span>
                      <span className={`tag tag--${tag.tone}`}>{tag.text}</span>
                      {/* Changing is offered where the reader guessed, or the choice was already changed. */}
                      {!row.error && row.options.length > 1 && (tag.tone !== 'ok' || fold(row.read.rest) in choices) && (
                        <Select
                          size="sm"
                          className="import-change"
                          label={`Ingredient for “${row.read.line}”`}
                          value={row.chosen ? optionKey(row.chosen) : ''}
                          options={row.options.map(o => ({
                            value: optionKey(o),
                            label: o.kind === 'new' ? `New: ${o.name}` : o.ingredient.name,
                          }))}
                          onChange={key => setChoices(c => ({ ...c, [fold(row.read.rest)]: key }))}
                        />
                      )}
                    </li>
                  );
                })}
              </ul>

              {newNames.length > 0 && (
                <div className="import-new">
                  <p>
                    {listOf(newNames)} {newNames.length === 1 ? "isn't" : "aren't"} in your bar yet.
                    {newNames.length === 1 ? ' It' : ' They'}’ll be added when you save, marked as out of stock.
                  </p>
                  {categories.length > 0 && (
                    <Button type="button" variant="secondary" size="sm" onClick={() => setChoosingCategories(c => !c)} aria-expanded={choosingCategories}>
                      {choosingCategories ? 'Done' : 'Choose categories'}
                    </Button>
                  )}
                  {choosingCategories && (
                    <ul className="import-categories">
                      {newNames.map(n => (
                        <li key={n}>
                          <span>{n}</span>
                          <Select
                            size="sm"
                            label={`Category for ${n}`}
                            value={String(newCategories[fold(n)] ?? 'none')}
                            options={[
                              { value: 'none', label: 'No category' },
                              ...categories.map(c => ({ value: String(c.id), label: c.name })),
                            ]}
                            onChange={v => setNewCategories(c => ({ ...c, [fold(n)]: v === 'none' ? null : Number(v) }))}
                          />
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {read.garnish && <p className="import-garnish"><span className="form-label">Garnish</span> {read.garnish}</p>}
              {notes && (
                <div className="import-notes">
                  <span className="form-label">Notes</span>
                  <p>{notes}</p>
                </div>
              )}
              {read.sourceUrl && <p className="import-garnish"><span className="form-label">Source</span> {read.sourceUrl}</p>}

              {error && <p role="alert" className="form-error">{error}</p>}

              <div className="import-actions">
                <Button type="button" variant="secondary" onClick={editFirst}>Edit before saving</Button>
                <Button type="button" variant="primary" onClick={() => void save()} disabled={saving}>
                  {saving ? 'Saving…' : `Save ${name.trim() || 'recipe'}`}
                </Button>
              </div>
            </>
          )}
        </section>
      </div>}
    </div>
  );
}
