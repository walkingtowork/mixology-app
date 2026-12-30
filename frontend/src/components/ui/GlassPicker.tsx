import type { ReactNode } from 'react';
import type { DrinkColor, GarnishType, PictureType } from '../../types/cocktails';
import PictureIcon from './PictureIcon';
import TilePicker from './TilePicker';

interface NoGlass {
  label: string;
  art: ReactNode;
  /** Put it after the glasses rather than before them. */
  last?: boolean;
}

interface GlassPickerProps<T extends PictureType> {
  label: string;
  /** What there is to pick from: GLASSES for a recipe, PICTURES for an account. */
  options: readonly { value: T; label: string }[];
  value: T | '';
  onChange: (glass: T | '') => void;
  /** As TilePicker's. */
  compact?: boolean;
  /** The tile for choosing none: a recipe's automatic glass, or an account's initial. */
  none: NoGlass;
  /** What to draw the glasses with. */
  color?: DrinkColor | '';
  /** The drink's garnish, drawn on each. Left out, each glass has its usual one. */
  garnish?: GarnishType;
}

/** Glass tiles that work as a radio group (design/redesign-spec.md, Glass picker). */
export default function GlassPicker<T extends PictureType>({
  label, options, value, onChange, compact, none, color, garnish,
}: GlassPickerProps<T>) {
  const noGlass = { value: '' as const, label: none.label, art: none.art };
  const glasses = options.map(o => ({ ...o, art: <PictureIcon picture={o.value} size={40} color={color} garnish={garnish} /> }));
  return (
    <TilePicker<T | ''>
      label={label} value={value} onChange={onChange} compact={compact}
      choices={none.last ? [...glasses, noGlass] : [noGlass, ...glasses]}
    />
  );
}
