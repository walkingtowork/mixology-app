import { useId, useState } from 'react';
import { flushSync } from 'react-dom';
import type { KeyboardEvent } from 'react';
import type { Ingredient } from '../../types/cocktails';
import { formatAmount } from './library';
import { bottleNote, dropNote, newLine, noteLine, optionName, resolveLines, splitPrep, writeLine, type Line, type LineOption, type ResolvedLine } from './lineReader';

interface Props {
  lines: Line[];
  ingredients: Ingredient[];
  /** Takes an update from the current lines (as setState does), so a late blur can't undo a commit. */
  onChange: (update: (lines: Line[]) => Line[]) => void;
  /** Lines whose problem should show now: tried to commit, left, or tried to save. */
  shown: ReadonlySet<string>;
  onShownChange: (update: (shown: Set<string>) => Set<string>) => void;
  /** The recipe's notes, updated: how to prepare an ingredient, or the bottle a broader one stands in for. */
  onNotes: (update: (notes: string) => string) => void;
}

/**
 * Measure-first ingredient entry (design/redesign-spec.md, Ingredient line): each line is
 * typed the way recipes are written, "¾ oz lime juice". The amount and unit are read from
 * the start, and the rest is matched against the bar as you type. Enter commits a line and
 * starts the next; ↑ and ↓ choose a different match; Escape undoes the edit.
 *
 * The last line is where the next ingredient is typed, and its input stays put: committing
 * it adds a row above and empties it, so focus never moves and fast typing loses nothing.
 */
export default function IngredientLines({ lines, ingredients, onChange, shown, onShownChange, onNotes }: Props) {
  /** The line being edited, and how it was before, for Escape. */
  const [editing, setEditing] = useState<{ key: string; original: Line } | null>(null);
  const resolved = resolveLines(lines, ingredients);
  const hintId = useId();

  const patch = (key: string, change: Partial<Line>) =>
    onChange(cur => cur.map(l => (l.key === key ? { ...l, ...change } : l)));

  const show = (key: string) => onShownChange(s => (s.has(key) ? s : new Set(s).add(key)));

  /**
   * Rewrites a good line in standard form ("¾ oz Lime juice") and pins it to its ingredient.
   * The last line's text moves into a new row above it, and the last line empties for the
   * next ingredient. Worked out from the current lines, so a second call (Enter, then the
   * blur) changes nothing.
   */
  const commit = (key: string) => {
    const at = lines.findIndex(l => l.key === key);
    const isComposer = at === lines.length - 1;
    // A line keeps only the ingredient, so the rest of what it says moves to the notes.
    if (at >= 0 && lines[at].text.trim() && !resolved[at].error) onNotes(notes => noteLine(notes, lines[at], resolved[at]).notes);
    onChange(cur => {
      const index = cur.findIndex(l => l.key === key);
      const r = index >= 0 ? resolveLines(cur, ingredients)[index] : null;
      if (!r || r.error || !r.chosen || r.amount === null || r.unit === null) return cur;
      const done = {
        ...cur[index],
        text: writeLine(r.amount, r.unit, optionName(r.chosen), formatAmount),
        pinnedId: r.chosen.kind === 'ingredient' ? r.chosen.ingredient.id : null,
        choice: 0,
        from: { name: optionName(r.chosen), written: r.written },
        note: bottleNote(r.chosen, r.written),
      };
      if (index < cur.length - 1) return cur.map((l, i) => (i === index ? done : l));
      return [...cur.slice(0, -1), { ...done, key: newLine().key }, { ...newLine(), key }];
    });
    // The emptied last line starts fresh: no problem shown until it's tried again.
    if (isComposer) onShownChange(s => { if (!s.has(key)) return s; const n = new Set(s); n.delete(key); return n; });
  };

  const inputId = (key: string) => `${hintId}-${key}`;
  const composer = () => document.querySelector<HTMLInputElement>(`#${CSS.escape(inputId(lines.at(-1)!.key))}`);

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>, index: number) => {
    const line = lines[index];
    const r = resolved[index];
    if (e.key === 'Enter' && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();   // never submits the form: ⌘↵ does that
      if (!line.text.trim()) return;
      show(line.key);
      if (r.error) return;
      const wasRow = index < lines.length - 1;
      // Rendered at once, so the next keystroke lands in the right input.
      flushSync(() => { commit(line.key); setEditing(wasRow ? null : { key: line.key, original: { ...line, text: '', pinnedId: null, choice: 0 } }); });
      if (wasRow) composer()?.focus();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (r.options.length < 2) return;
      e.preventDefault();
      patch(line.key, { choice: line.choice + (e.key === 'ArrowDown' ? 1 : -1), pinnedId: null });
    } else if (e.key === 'Escape' && editing?.key === line.key) {
      e.preventDefault();
      patch(line.key, { text: editing.original.text, pinnedId: editing.original.pinnedId, choice: editing.original.choice });
      setEditing(null);
      e.currentTarget.blur();
    }
  };

  const onBlur = (index: number) => {
    const line = lines[index];
    if (editing?.key === line.key) setEditing(null);
    if (!line.text.trim()) return;
    show(line.key);
    commit(line.key);
  };

  const remove = (line: Line) => {
    onNotes(notes => dropNote(notes, line.note));
    onChange(cur => cur.filter(l => l.key !== line.key));
  };

  return (
    <div className="lines">
      <ul className="lines-list">
        {lines.map((line, i) => {
          const r = resolved[i];
          const isLast = i === lines.length - 1;
          const isEditing = editing?.key === line.key || (isLast && !line.text.trim());
          const problem = shown.has(line.key) ? r.error : null;
          return (
            <li key={line.key} className={`line${problem ? ' line--problem' : ''}`}>
              {isEditing || isLast ? (
                <LineEditor
                  id={inputId(line.key)}
                  line={line}
                  resolved={r}
                  blank={isLast && !line.text.trim()}
                  problem={problem}
                  hintId={`${inputId(line.key)}-hint`}
                  onText={text => patch(line.key, { text, choice: 0 })}
                  onPick={choice => patch(line.key, { choice, pinnedId: null })}
                  onFocus={() => setEditing({ key: line.key, original: line })}
                  onKeyDown={e => onKeyDown(e, i)}
                  onBlur={() => onBlur(i)}
                />
              ) : (
                <LineRow
                  resolved={r}
                  problem={problem}
                  onEdit={() => {
                    flushSync(() => setEditing({ key: line.key, original: line }));
                    document.getElementById(inputId(line.key))?.focus();
                  }}
                  onRemove={() => remove(line)}
                />
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function StockChip({ option }: { option: LineOption }) {
  if (option.kind === 'new') return <span className="tag tag--info">new</span>;
  const stock = option.ingredient.stock_level;
  if (stock === 0) return <span className="tag tag--danger">out</span>;
  if (stock <= 25) return <span className="tag tag--warm">low</span>;
  return <span className="tag tag--ok">in bar</span>;
}

/** The unit to show beside the amount: something counted has "×" above one, and never the word. */
const shownUnit = ({ amount, unit }: ResolvedLine) => (unit === 'whole' ? (Number(amount) > 1 ? '×' : '') : unit ?? '');

/** A committed line: amount, unit, ingredient and its stock. Click to edit. */
function LineRow({ resolved: r, problem, onEdit, onRemove }: {
  resolved: ResolvedLine; problem: string | null; onEdit: () => void; onRemove: () => void;
}) {
  const name = r.chosen ? optionName(r.chosen) : r.rest;
  return (
    <>
      <div className="line-row">
        <button type="button" className="line-read" onClick={onEdit} aria-label={`Edit ${r.amount !== null ? formatAmount(r.amount) : ''} ${shownUnit(r)} ${name}`.replace(/\s+/g, ' ')}>
          <span className="line-amount">{r.amount !== null ? formatAmount(r.amount) : '–'}</span>
          <span className="line-unit">{shownUnit(r)}</span>
          <span className="line-name">{name}</span>
          {r.chosen && <StockChip option={r.chosen} />}
        </button>
        <button type="button" className="line-remove" onClick={onRemove} aria-label={`Remove ${name}`}>×</button>
      </div>
      {problem && <p className="line-problem" role="alert">{problem}</p>}
    </>
  );
}

/** The line being typed, with what it reads as underneath. */
function LineEditor({ id, line, resolved: r, blank, problem, hintId, onText, onPick, onFocus, onKeyDown, onBlur }: {
  id: string;
  line: Line;
  resolved: ResolvedLine;
  blank: boolean;
  problem: string | null;
  hintId: string;
  onText: (text: string) => void;
  onPick: (choice: number) => void;
  onFocus: () => void;
  onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => void;
  onBlur: () => void;
}) {
  const chosenIndex = r.chosen ? r.options.findIndex(o => optionName(o) === optionName(r.chosen!)) : -1;
  const rest = r.options.map((o, i) => ({ o, i })).filter(({ i }) => i !== chosenIndex);
  // Room for three, one of them always the ingredient as written.
  const asNew = rest.slice(3).filter(({ o }) => o.kind === 'new');
  const others = [...rest.slice(0, 3 - asNew.length), ...asNew];
  const typing = Boolean(line.text.trim());
  const { prep } = splitPrep(line.text);
  return (
    <div className="line-editing">
      <input
        id={id}
        className="line-input"
        aria-label={blank ? 'Next ingredient' : 'Ingredient line'}
        aria-describedby={typing ? hintId : undefined}
        aria-invalid={problem ? true : undefined}
        placeholder={blank ? 'Type the next line… e.g. ¾ oz lime juice' : undefined}
        value={line.text}
        autoComplete="off"
        spellCheck={false}
        onChange={e => onText(e.target.value)}
        onFocus={onFocus}
        onKeyDown={onKeyDown}
        onBlur={onBlur}
      />
      {typing && (
        <div className="line-reads" id={hintId} aria-live="polite">
          <span className="line-reads-label">Reads as</span>
          {r.amount !== null && <span className="tag tag--info">{formatAmount(r.amount)}</span>}
          {r.unit && r.unit !== 'whole' && <span className="tag tag--info">{r.unit}</span>}
          {r.chosen && (
            <span className={`tag ${r.chosen.kind === 'new' ? 'tag--warm' : 'tag--ok'}`}>
              {r.chosen.kind === 'new' ? `New ingredient: ${r.chosen.name}` : r.chosen.ingredient.name} ↵
            </span>
          )}
          {prep && <span className="tag tag--plain">In the notes: {prep}</span>}
          {others.length > 0 && <span className="line-reads-or">or</span>}
          {others.map(({ o, i }) => (
            <button
              key={optionName(o) + o.kind}
              type="button"
              className="line-alt"
              // Keep focus in the line, so choosing doesn't commit it first.
              onMouseDown={e => e.preventDefault()}
              onClick={() => onPick(i)}
            >
              {o.kind === 'new' ? `+ new "${o.name}"` : o.ingredient.name}
            </button>
          ))}
          {others.length > 0 && <span className="line-reads-key">↑↓</span>}
        </div>
      )}
      {problem && <p className="line-problem" role="alert">{problem}</p>}
    </div>
  );
}
