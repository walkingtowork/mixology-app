import { useId, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { GARNISH_LABELS, GARNISHES, type GarnishType } from '../../types/cocktails';
import type { Measured } from '../../utils/drinkColors';
import { drinkGarnish, readGarnish } from '../../utils/drinkGarnish';
import Button from '../ui/Button';
import DrinkGlass from '../ui/DrinkGlass';
import TilePicker from '../ui/TilePicker';
import type { RecipeFields } from './recipeDraft';

/**
 * The garnish as it's written, and beside it the picture that makes, which opens a choice of others.
 * The choice is in the form, not over it, and stays open until it's closed.
 */
export default function GarnishField({ fields, poured, onChange }: {
  fields: RecipeFields;
  /** The ingredients read so far. */
  poured: Measured[];
  onChange: (change: Partial<Pick<RecipeFields, 'garnish' | 'garnishArt'>>) => void;
}) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLDivElement>(null);
  const pickerId = useId();
  const read = readGarnish(fields.garnish);
  const auto = read ?? 'none';

  const drawn = (garnish: GarnishType, size: number) => (
    <DrinkGlass recipe={{ ...fields, ingredients: poured, garnish_art: garnish }} size={size} />
  );

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || !open) return;
    e.preventDefault();   // or it would close the menu planner's drawer too
    button.current?.querySelector('button')?.focus();
    setOpen(false);
  };

  return (
    <div className="field" onKeyDown={onKeyDown}>
      <label className="form-label" htmlFor="recipe-garnish">Garnish</label>
      <div className="garnish-row" ref={button}>
        <input id="recipe-garnish" className="form-input" value={fields.garnish} onChange={e => onChange({ garnish: e.target.value })} placeholder="Lemon twist, cherry…" autoComplete="off" />
        <Button
          type="button" className="garnish-change" aria-expanded={open} aria-controls={open ? pickerId : undefined}
          aria-label={`Garnish picture: ${GARNISH_LABELS[drinkGarnish({ garnish: fields.garnish, garnish_art: fields.garnishArt })]}`}
          onClick={() => setOpen(o => !o)}
        >
          {drawn(fields.garnishArt || auto, 36)}
          <span aria-hidden="true">▾</span>
        </Button>
      </div>
      {open && (
        <div id={pickerId} className="garnish-picker">
          <TilePicker<GarnishType | ''>
            label="Garnish picture" value={fields.garnishArt} onChange={g => onChange({ garnishArt: g })}
            choices={[
              { value: '', label: 'Auto', art: drawn(auto, 40) },
              ...GARNISHES.map(g => ({ ...g, art: drawn(g.value, 40) })),
            ]}
          />
          <p className="editor-hint">{autoHint(fields.garnish, read)}</p>
        </div>
      )}
    </div>
  );
}

function autoHint(written: string, read: GarnishType | null): string {
  if (read) return `Auto goes by the garnish you wrote: ${GARNISH_LABELS[read].toLowerCase()}.`;
  if (written.trim()) return "Auto has no picture for that, so the glass is plain.";
  return 'Auto goes by the garnish you write. With none, the glass is plain.';
}
