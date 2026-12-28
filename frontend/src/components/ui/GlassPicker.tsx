import { useRef } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import type { PictureType } from '../../types/cocktails';
import PictureIcon from './PictureIcon';
import './GlassPicker.css';

const NONE = { label: 'None', art: <span className="glass-tile-none" aria-hidden="true" /> };

interface GlassPickerProps<T extends PictureType> {
  label: string;
  /** What there is to pick from: GLASSES for a recipe, PICTURES for an account. */
  options: readonly { value: T; label: string }[];
  value: T | '';
  onChange: (glass: T | '') => void;
  /** On a phone, smaller tiles with their names hidden (still read out), to fit more on the screen. */
  compact?: boolean;
  /** The first tile, for no glass: "None" and an empty circle unless the caller has something better. */
  none?: { label: string; art: ReactNode };
}

/**
 * Glass tiles that work as a radio group (design/redesign-spec.md, Glass picker): Tab enters
 * at the chosen glass, the arrow keys move the choice, Home and End jump to either end.
 */
export default function GlassPicker<T extends PictureType>({ label, options, value, onChange, compact = false, none = NONE }: GlassPickerProps<T>) {
  const choices: { value: T | ''; label: string }[] = [{ value: '', label: none.label }, ...options];
  const tiles = useRef<(HTMLButtonElement | null)[]>([]);
  const current = Math.max(0, choices.findIndex(c => c.value === value));

  const choose = (index: number) => {
    const i = (index + choices.length) % choices.length;
    onChange(choices[i].value);
    tiles.current[i]?.focus();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (step) { e.preventDefault(); choose(current + step); }
    else if (e.key === 'Home') { e.preventDefault(); choose(0); }
    else if (e.key === 'End') { e.preventDefault(); choose(choices.length - 1); }
  };

  return (
    <div className={`glass-picker${compact ? ' glass-picker--compact' : ''}`} role="radiogroup" aria-label={label} onKeyDown={onKeyDown}>
      {choices.map((c, i) => (
        <button
          key={c.value || 'none'}
          ref={el => { tiles.current[i] = el; }}
          type="button"
          role="radio"
          aria-checked={i === current}
          tabIndex={i === current ? 0 : -1}
          className="glass-tile"
          onClick={() => choose(i)}
        >
          {c.value
            ? <PictureIcon picture={c.value} size={40} />
            : none.art}
          <span className="glass-tile-label">{c.label}</span>
        </button>
      ))}
    </div>
  );
}
