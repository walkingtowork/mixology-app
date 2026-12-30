import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, KeyboardEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { fetchCategories, fetchIngredients } from '../../services/cocktailsApi';
import { GLASS_LABELS, type Ingredient, type IngredientCategory } from '../../types/cocktails';
import Button from '../ui/Button';
import GlassIcon from '../ui/GlassIcon';
import LoadingSpinner from '../ui/LoadingSpinner';
import Select from '../ui/Select';
import { drinkVar, mixedColor } from '../../utils/drinkColors';
import { drinkGarnish } from '../../utils/drinkGarnish';
import { drinkGlass } from '../../utils/drinkGlass';
import { fold } from '../../utils/letters';
import ImportSeveral from './ImportSeveral';
import { formatAmount, formatMeasure } from './library';
import { addNote, bottleNote, namesIngredient, newLine, optionName, resolveLines, writeLine, type LineOption } from './lineReader';
import { clearImport, EMPTY_FIELDS, IMPORT_TEXT_KEY, IMPORT_VIDEO_KEY, measured, repeatedIngredient, repeatedMessage, saveRecipe, type ReadyLine, type RecipeDraft, type RecipeFields } from './recipeDraft';
import type { ReadIngredient } from './recipeReader';
import { isVideoLink, readText, readVideo, type Video } from './videoReader';
import VideoLink from './VideoLink';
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

/** The video kept from before the page was left, if there was one. */
function keptVideo(): Video | null {
  try {
    return JSON.parse(sessionStorage.getItem(IMPORT_VIDEO_KEY) ?? 'null') as Video | null;
  } catch {
    return null;
  }
}

/**
 * /recipes/import: paste a recipe and see it read (design/redesign-spec.md, Paste to import).
 * Nothing is written until Save, or until the editor saves after "Edit before saving".
 * A paste with several recipes in it opens as cards to choose from instead (ImportSeveral). A link
 * to a YouTube video fills the same box with its description (VideoLink), and is every recipe's source.
 */
export default function RecipeImport() {
  const navigate = useNavigate();
  const { search } = useLocation();

  const [bar, setBar] = useState<Ingredient[] | null>(null);
  const [categories, setCategories] = useState<IngredientCategory[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [text, setText] = useState(() => sessionStorage.getItem(IMPORT_TEXT_KEY) ?? '');
  /** The video the text is the description of, or that a recipe pasted here is from. */
  const [video, setVideo] = useState<Video | null>(keptVideo);
  /** The link tab: what's in it. Null while the text tab is showing. */
  const [link, setLink] = useState<string | null>(null);
  /** Read the link as soon as the tab opens: it was pasted into the text box. */
  const [readNow, setReadNow] = useState(false);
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

  useEffect(() => {
    if (video) sessionStorage.setItem(IMPORT_VIDEO_KEY, JSON.stringify(video));
    else sessionStorage.removeItem(IMPORT_VIDEO_KEY);
  }, [video]);

  const drinks = useMemo(() => readText(text, video), [text, video]);
  const several = drinks.length > 1;
  const read = drinks[0];
  /** The paste (and its video) whose drinks are laid out to choose from. Kept while the paste is looked at again,
   *  so going back to unchanged text keeps what was ticked and fixed. */
  const [reviewed, setReviewed] = useState<{ paste: string; video: Video | null } | null>(() => (several ? { paste: text, video } : null));
  const [reviewing, setReviewing] = useState(several);
  const pasted = useRef(false);
  const review = (paste: string, from: Video | null) => { setReviewed({ paste, video: from }); setReviewing(true); };
  /** What was chosen for one recipe means nothing for the next. */
  const forgetChoices = () => { setNameTyped(null); setChoices({}); setNewCategories({}); setError(null); };
  const startAgain = () => { setText(''); setVideo(null); setReviewed(null); setReviewing(false); forgetChoices(); };

  /** Opens a video's description, or, when no recipe is written in it, a box to paste one from elsewhere. */
  const openVideo = (from: Video, description: string) => {
    const found = readVideo(from, description).length;
    setVideo(from);
    setText(found ? description : '');
    setLink(null);
    forgetChoices();
    setReviewed(null);
    setReviewing(false);
    if (found > 1) review(description, from);
  };

  const onText = (e: ChangeEvent<HTMLTextAreaElement>) => {
    const next = e.target.value;
    const wasPasted = pasted.current;
    pasted.current = false;
    if (wasPasted && isVideoLink(next)) { setLink(next.trim()); setReadNow(true); return; }
    // Cleared, or pasted over: the next recipe isn't from this video.
    const from = !next.trim() || (wasPasted && text.trim() && !next.includes(text.trim())) ? null : video;
    setVideo(from);
    setText(next);
    setError(null);
    // A pasted list opens its drinks at once; one being typed waits for the button.
    if (wasPasted && readText(next, from).length > 1) review(next, from);
    if (!next.trim()) forgetChoices();
  };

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
    garnishArt: '',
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
      clearImport();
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
        <p className="muted">Paste a recipe, a whole list or a YouTube link, and check it over. Nothing is saved until you say so.</p>
      </header>

      <nav className="import-tabs" aria-label="How to start">
        <button type="button" className="import-tab" aria-current={link === null ? 'page' : undefined} onClick={() => setLink(null)}>Paste text</button>
        <button type="button" className="import-tab" aria-current={link === null ? undefined : 'page'} onClick={() => { setReadNow(false); setLink(l => l ?? ''); }}>Paste a link</button>
        <Link className="import-tab" to={{ pathname: '/recipes/new', search }}>Start blank</Link>
      </nav>

      {link !== null && (
        <VideoLink link={link} onLink={setLink} readNow={readNow} onRead={openVideo} />
      )}

      {link === null && video && (
        <div className="import-video">
          <p>
            From <a href={video.url} target="_blank" rel="noopener noreferrer">{video.title || video.url}</a>
            {text.trim() ? <span className="muted">Kept as the source of what you save.</span> : (
              <span role="status">
                {video.title && 'There’s no recipe written in its description. '}
                If it’s in the comments or on the screen, paste or type it here. The video stays its source.
              </span>
            )}
          </p>
          {/* The cards have their own Clear all, which asks first. */}
          {!reviewing && <Button type="button" size="sm" onClick={startAgain}>Clear</Button>}
        </div>
      )}

      {reviewed !== null && bar && (
        <div hidden={!reviewing || link !== null}>
          <ImportSeveral
            key={`${reviewed.video?.url} ${reviewed.paste}`}
            paste={reviewed.paste}
            video={reviewed.video}
            bar={bar}
            onIngredient={ingredient => setBar(b => [...(b ?? []), ingredient])}
            onSaved={() => { setText(''); setVideo(null); }}
            onBack={() => setReviewing(false)}
            onMore={startAgain}
          />
        </div>
      )}
      {link === null && reviewing && !bar && (loadError
        ? <p role="alert" className="form-error">{loadError}</p>
        : <LoadingSpinner label="Loading your bar…" />)}

      {link === null && !reviewing && <div className={`import-grid${video && text ? ' import-grid--video' : ''}`}>
        <section className="card import-paste">
          <label className="form-label" htmlFor="import-text">{video ? 'Recipe text' : 'What you pasted'}</label>
          <textarea
            id="import-text"
            className="form-input import-text"
            value={text}
            onPaste={() => { pasted.current = true; }}
            onChange={onText}
            placeholder={PLACEHOLDER}
            spellCheck={false}
            autoFocus={!video || !text}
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
                <Button type="button" variant="primary" onClick={() => review(text, video)}>Review {drinks.length} drinks</Button>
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
                <GlassIcon glass={glass} size={28} tooltip={false} liquid={drinkVar(color)} garnish={drinkGarnish(read)} />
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
