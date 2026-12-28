import { useRadioTiles } from '../../hooks/useRadioTiles';
import { DRINK_COLORS, type DrinkColor } from '../../types/cocktails';
import { drinkVar } from '../../utils/drinkColors';
import './ColorPicker.css';

/** The drink colours as a radio group, with a first choice for none of them. */
export default function ColorPicker({ label, value, onChange, none, noneColor }: {
  label: string;
  value: DrinkColor | '';
  onChange: (color: DrinkColor | '') => void;
  /** Names the choice of no colour, such as "Original". */
  none: string;
  /** The colour that no choice comes out as, shown in its dot. */
  noneColor?: DrinkColor | '';
}) {
  const choices: { value: DrinkColor | ''; label: string }[] = [{ value: '', label: none }, ...DRINK_COLORS];
  const { group, tile } = useRadioTiles(choices.map(c => c.value), value, onChange);
  return (
    <div className="color-picker-box">
      <div className="color-picker" aria-label={label} {...group}>
        {choices.map((c, i) => (
          <button key={c.value || 'none'} className="color-choice" {...tile(i)}>
            <span className={`color-dot${c.value ? '' : ' color-dot--none'}`} style={{ background: drinkVar(c.value || noneColor) }} />
            <span className="color-choice-label">{c.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
