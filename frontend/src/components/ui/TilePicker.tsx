import type { ReactNode } from 'react';
import { useRadioTiles } from '../../hooks/useRadioTiles';
import './TilePicker.css';

/** Pictures with names under them that work as a radio group (design/redesign-spec.md, Glass picker). */
export default function TilePicker<T extends string>({ label, choices, value, onChange, compact = false }: {
  label: string;
  choices: { value: T; label: string; art: ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  /** More tiles to a row. On a phone their names are hidden (still read out), to fit more on the
   *  screen. */
  compact?: boolean;
}) {
  const { group, tile } = useRadioTiles(choices.map(c => c.value), value, onChange);
  return (
    <div className={`tile-picker${compact ? ' tile-picker--compact' : ''}`} aria-label={label} {...group}>
      {choices.map((c, i) => (
        <button key={c.value || 'auto'} className="tile" {...tile(i)}>
          {c.art}
          <span className="tile-label">{c.label}</span>
        </button>
      ))}
    </div>
  );
}
