import { useRef } from 'react';
import type { KeyboardEvent } from 'react';
import { GLASSES, type GlassType } from '../../types/cocktails';
import GlassIcon from './GlassIcon';
import './GlassPicker.css';

type Choice = GlassType | '';
const CHOICES: { value: Choice; label: string }[] = [{ value: '', label: 'None' }, ...GLASSES];

interface GlassPickerProps {
  label: string;
  value: Choice;
  onChange: (glass: Choice) => void;
}

/**
 * Glass tiles that work as a radio group (design/redesign-spec.md, Glass picker): Tab enters
 * at the chosen glass, the arrow keys move the choice, Home and End jump to either end.
 */
export default function GlassPicker({ label, value, onChange }: GlassPickerProps) {
  const tiles = useRef<(HTMLButtonElement | null)[]>([]);
  const current = Math.max(0, CHOICES.findIndex(c => c.value === value));

  const choose = (index: number) => {
    const i = (index + CHOICES.length) % CHOICES.length;
    onChange(CHOICES[i].value);
    tiles.current[i]?.focus();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (step) { e.preventDefault(); choose(current + step); }
    else if (e.key === 'Home') { e.preventDefault(); choose(0); }
    else if (e.key === 'End') { e.preventDefault(); choose(CHOICES.length - 1); }
  };

  return (
    <div className="glass-picker" role="radiogroup" aria-label={label} onKeyDown={onKeyDown}>
      {CHOICES.map((c, i) => (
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
            ? <GlassIcon glass={c.value} size={40} tooltip={false} />
            : <span className="glass-tile-none" aria-hidden="true" />}
          <span className="glass-tile-label">{c.label}</span>
        </button>
      ))}
    </div>
  );
}
