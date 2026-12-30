import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { fetchRecipes } from '../../services/cocktailsApi';
import type { Ingredient, Recipe } from '../../types/cocktails';
import { fold } from '../../utils/letters';
import Button from '../ui/Button';
import ConfirmModal from '../ui/ConfirmModal';
import DrinkGlass from '../ui/DrinkGlass';
import LoadingSpinner from '../ui/LoadingSpinner';
import IngredientLines from './IngredientLines';
import { drinkName, readCard, startCards, type DrinkCard } from './importCards';
import { formatAmount, formatMeasure } from './library';
import { namesIngredient, optionName, type ResolvedLine } from './lineReader';
import { EMPTY_FIELDS, measured, saveRecipe, type ReadyLine } from './recipeDraft';
import type { Video } from './videoReader';

interface Props {
  /** The text the drinks are read from. A different paste is a different list (give it a key). */
  paste: string;
  /** The video whose description it is, if it is one. */
  video: Video | null;
  bar: Ingredient[];
  /** A new ingredient now exists: add it to `bar`, so nothing creates it again. */
  onIngredient: (ingredient: Ingredient) => void;
  /** Every ticked drink is saved. */
  onSaved: () => void;
  onBack: () => void;
  /** Forget this paste and start again. */
  onMore: () => void;
}

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/**
 * The drinks found in one paste, a card each with every ingredient showing: tick the ones to
 * keep, fix a line where it is, and save them together. An unticked drink adds nothing, not
 * even its new ingredients.
 */
export default function ImportSeveral({ paste, video, bar, onIngredient, onSaved, onBack, onMore }: Props) {
  const { search } = useLocation();
  /** The names already in the library, once known. */
  const [have, setHave] = useState<ReadonlySet<string> | null>(null);
  const [haveUnknown, setHaveUnknown] = useState(false);
  const [cards, setCards] = useState<DrinkCard[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [saved, setSaved] = useState<Recipe[]>([]);
  /** Which drink of how many is being saved. */
  const [progress, setProgress] = useState<[number, number] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [clearing, setClearing] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  const doneTitle = useRef<HTMLHeadingElement>(null);

  // The bar as it was when the cards opened: ingredients saved since don't start them again.
  const startBar = useRef(bar);
  useEffect(() => {
    let ignore = false;
    const start = (names: ReadonlySet<string>) => { setHave(names); setCards(startCards(paste, names, startBar.current, video)); };
    fetchRecipes()
      .then(recipes => { if (!ignore) start(new Set(recipes.map(r => drinkName(r.name)))); })
      // Not knowing what's there already is no reason to stop: say so and carry on.
      .catch(() => { if (!ignore) { setHaveUnknown(true); start(new Set()); } });
    return () => { ignore = true; };
  }, [paste, video]);

  useEffect(() => { if (done) doneTitle.current?.focus(); }, [done]);

  if (!have) return <LoadingSpinner label="Reading your drinks…" />;

  if (done) {
    return (
      <section className="card several-done">
        <h2 className="section-title" ref={doneTitle} tabIndex={-1}>{count(saved.length, 'recipe')} saved</h2>
        <ul className="several-saved">
          {saved.map(r => <li key={r.id}><Link to={`/recipes/${r.id}`}>{r.name}</Link></li>)}
        </ul>
        <div className="import-actions">
          <Button type="button" variant="secondary" onClick={onMore}>Import more</Button>
          <Link className="btn btn-primary" to={{ pathname: '/recipes', search }}>See your recipes</Link>
        </div>
      </section>
    );
  }

  const read = cards.map(card => ({ card, ...readCard(card, bar) }));
  const ticked = read.filter(r => r.card.ticked);
  const newNames = new Set(ticked.flatMap(r => r.newNames.map(fold)));
  const again = ticked.filter(r => have.has(drinkName(r.card.name))).length;
  const saving = progress !== null;

  const patch = (key: string, change: Partial<DrinkCard> | ((c: DrinkCard) => Partial<DrinkCard>)) => {
    setError(null);
    setCards(cur => cur.map(c => (c.key === key ? { ...c, ...(typeof change === 'function' ? change(c) : change) } : c)));
  };

  /** Opens a card to edit, with whatever is wrong in it showing. */
  const open = (card: DrinkCard) => {
    patch(card.key, c => ({ shown: new Set(c.lines.filter(l => l.text.trim()).map(l => l.key)) }));
    setEditing(card.key);
  };

  const save = async () => {
    if (saving || !ticked.length) return;
    const wrong = ticked.find(r => r.problem);
    if (wrong) {
      open(wrong.card);
      setError(`${wrong.card.name.trim() || 'A drink with no name'}: ${wrong.problem} Or untick it.`);
      const at = [...list.current!.children][cards.indexOf(wrong.card)];
      at?.scrollIntoView?.({ block: 'center' });
      return;
    }
    setEditing(null);
    setError(null);
    // Drinks can share a new ingredient, which is created with the first of them.
    const created = new Map<string, Ingredient>();
    let n = 0;
    try {
      for (const { card, lines } of ticked) {
        setProgress([++n, ticked.length]);
        const ready = lines.map(l => {
          const made = l.chosen!.kind === 'new' && created.get(fold(l.chosen!.name));
          return { ...l, chosen: made ? { kind: 'ingredient', ingredient: made } : l.chosen } as ReadyLine;
        });
        const { glass, sourceUrl } = card.read;
        const recipe = await saveRecipe(null, { ...EMPTY_FIELDS, name: card.name, garnish: card.garnish, glass: glass ?? '', notes: card.notes, sourceUrl }, ready, {
          newIngredient: () => ({ stock_level: 0 }),
          onCreated: (_, ingredient) => { created.set(fold(ingredient.name), ingredient); onIngredient(ingredient); },
        });
        setSaved(s => [...s, recipe]);
        // Gone from the list at once: saving again after a failure must not add it twice.
        setCards(cur => cur.filter(c => c.key !== card.key));
      }
      setDone(true);
      onSaved();
    } catch (err) {
      const why = err instanceof Error ? err.message : 'Failed to save the recipe.';
      setError(n > 1 ? `Saved ${n - 1} of ${ticked.length}, then stopped. ${why}` : why);
    } finally {
      setProgress(null);
    }
  };

  const allTicked = ticked.length === cards.length;
  return (
    <div className="several">
      <div className="several-head">
        <h2 className="section-title" role="status">{count(cards.length, 'drink')} found</h2>
        <Button type="button" size="sm" disabled={saving} onClick={() => setCards(cur => cur.map(c => ({ ...c, ticked: !allTicked })))}>
          {allTicked ? 'Untick all' : 'Tick all'}
        </Button>
        <Button type="button" size="sm" disabled={saving} onClick={onBack}>{video ? 'Edit the text' : 'Edit pasted text'}</Button>
        <Button type="button" size="sm" className="danger-text" disabled={saving} onClick={() => setClearing(true)}>Clear all</Button>
      </div>
      {video && <p className="muted">Tick the ones you want to keep.</p>}
      {haveUnknown && <p className="muted">Couldn’t check which of these you already have.</p>}

      <ul className="several-grid" ref={list} inert={saving}>
        {read.map(({ card, lines, newNames: news, toCheck, note }) => {
          const isEditing = editing === card.key;
          const owned = have.has(drinkName(card.name));
          const name = card.name.trim() || 'No name yet';
          return (
            <li key={card.key} className={`several-card${card.ticked ? ' several-card--on' : ''}${owned ? ' several-card--owned' : ''}`}>
              <label className="several-top">
                <input type="checkbox" checked={card.ticked} onChange={e => patch(card.key, { ticked: e.target.checked })} />
                <DrinkGlass recipe={{ name: card.name, notes: card.notes, garnish: card.garnish, glass: card.read.glass, ingredients: measured(lines) }} size={42} tooltip />
                <span className="several-name">{name}</span>
              </label>

              {isEditing ? (
                <div className="several-edit">
                  <div className="field">
                    <label className="form-label" htmlFor={`${card.key}-name`}>Name</label>
                    <input id={`${card.key}-name`} className="form-input" value={card.name} autoComplete="off" onChange={e => patch(card.key, { name: e.target.value })} />
                  </div>
                  <IngredientLines
                    lines={card.lines}
                    ingredients={bar}
                    onChange={update => patch(card.key, c => ({ lines: update(c.lines) }))}
                    shown={card.shown}
                    onShownChange={update => patch(card.key, c => ({ shown: update(c.shown) }))}
                    onNotes={update => patch(card.key, c => ({ notes: update(c.notes) }))}
                  />
                  <div className="field">
                    <label className="form-label" htmlFor={`${card.key}-garnish`}>Garnish</label>
                    <input id={`${card.key}-garnish`} className="form-input" value={card.garnish} autoComplete="off" onChange={e => patch(card.key, { garnish: e.target.value })} />
                  </div>
                  <div className="field">
                    <label className="form-label" htmlFor={`${card.key}-notes`}>Method and notes</label>
                    <textarea id={`${card.key}-notes`} className="form-input" rows={4} value={card.notes} onChange={e => patch(card.key, { notes: e.target.value })} />
                  </div>
                </div>
              ) : (
                <>
                  <ul className="several-lines">
                    {lines.map((line, i) => <DrinkLine key={i} line={line} />)}
                  </ul>
                  {card.garnish && <p className="several-extra"><b>Garnish</b> {card.garnish}</p>}
                  {card.notes && <p className="several-extra several-notes"><b>Notes</b> {card.notes}</p>}
                </>
              )}

              {note && <p className="field-error">{note}</p>}

              <div className="several-foot">
                <span className="several-tags">
                  {toCheck > 0 && <span className="tag tag--danger">{toCheck} to check</span>}
                  {news.length > 0 && <span className="tag tag--warm">{news.length} new</span>}
                  {owned && <span className="tag tag--warn">You already have this</span>}
                </span>
                <button
                  type="button"
                  className="link-button several-edit-button"
                  aria-label={`${isEditing ? 'Done with' : toCheck ? 'Fix' : 'Edit'} ${name}`}
                  onClick={() => (isEditing ? setEditing(null) : open(card))}
                >
                  {isEditing ? 'Done' : toCheck ? 'Fix' : 'Edit'}
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="several-save">
        {error
          ? <p role="alert" className="form-error">{error}</p>
          : (
            <p>
              <b>{ticked.length} of {cards.length} ticked</b>
              {again > 0 && <span className="several-again">{again} you already have: saving adds a second copy</span>}
              {newNames.size > 0 && <span className="muted">{count(newNames.size, 'new ingredient')}, added as out of stock</span>}
            </p>
          )}
        <Button type="button" variant="primary" disabled={saving || !ticked.length} onClick={() => void save()}>
          {progress ? `Saving ${progress[0]} of ${progress[1]}…` : `Save ${count(ticked.length, 'recipe')}`}
        </Button>
      </div>

      {clearing && (
        <ConfirmModal
          title="Clear all?"
          message={`This clears the ${count(cards.length, 'drink')} here and ${video ? 'the video they came from' : 'what you pasted'}. ${saved.length ? 'The ones already saved stay in your recipes.' : 'Nothing has been saved.'}`}
          confirmLabel="Clear all"
          danger
          onConfirm={onMore}
          onCancel={() => setClearing(false)}
        />
      )}
    </div>
  );
}

/** One ingredient as it will be saved, saying so where that isn't what was pasted. */
function DrinkLine({ line }: { line: ResolvedLine & { text: string } }) {
  if (line.error || !line.chosen) return <li className="several-line several-line--problem"><b>?</b><span>{line.text}</span></li>;
  const isNew = line.chosen.kind === 'new';
  const matched = line.chosen.kind === 'ingredient' && !namesIngredient(line.written, line.chosen.ingredient);
  return (
    <li className="several-line">
      <b>{line.unit ? formatMeasure(line.amount!, line.unit) : formatAmount(line.amount!)}</b>
      <span>
        {optionName(line.chosen)}
        {isNew && <small> new</small>}
        {matched && <small> for “{line.written}”</small>}
      </span>
    </li>
  );
}
