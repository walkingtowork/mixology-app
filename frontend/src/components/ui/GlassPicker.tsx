import type { ReactNode } from 'react';
import { useRadioTiles } from '../../hooks/useRadioTiles';
import type { DrinkColor, PictureType } from '../../types/cocktails';
import PictureIcon from './PictureIcon';
import './GlassPicker.css';

interface NoGlass {
  label: string;
  art: ReactNode;
  /** Put it after the glasses rather than before them. */
  last?: boolean;
}

const NONE: NoGlass = { label: 'None', art: <span className="glass-tile-none" aria-hidden="true" /> };

interface GlassPickerProps<T extends PictureType> {
  label: string;
  /** What there is to pick from: GLASSES for a recipe, PICTURES for an account. */
  options: readonly { value: T; label: string }[];
  value: T | '';
  onChange: (glass: T | '') => void;
  /** All ten glasses on one row, or rows of five where that won't fit. On a phone the names are
   *  hidden (still read out), to fit more on the screen. */
  compact?: boolean;
  /** The tile for no glass: "None" and an empty circle unless the caller has something better. */
  none?: NoGlass;
  /** What to draw the glasses with. */
  color?: DrinkColor | '';
}

/** Glass tiles that work as a radio group (design/redesign-spec.md, Glass picker). */
export default function GlassPicker<T extends PictureType>({
  label, options, value, onChange, compact = false, none = NONE, color,
}: GlassPickerProps<T>) {
  const noGlass = { value: '' as const, label: none.label };
  const choices: { value: T | ''; label: string }[] = none.last ? [...options, noGlass] : [noGlass, ...options];
  const { group, tile } = useRadioTiles(choices.map(c => c.value), value, onChange);
  return (
    <div className={`glass-picker${compact ? ' glass-picker--compact' : ''}`} aria-label={label} {...group}>
      {choices.map((c, i) => (
        <button key={c.value || 'none'} className="glass-tile" {...tile(i)}>
          {c.value
            ? <PictureIcon picture={c.value} size={40} color={color} />
            : none.art}
          <span className="glass-tile-label">{c.label}</span>
        </button>
      ))}
    </div>
  );
}
