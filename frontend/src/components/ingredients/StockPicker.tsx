import { useId } from 'react';
import type { StockLevel } from '../../types/cocktails';
import { STOCK_LEVELS } from './ingredients';

interface Props {
  value: StockLevel;
  onChange: (level: StockLevel) => void;
  /** The group's accessible name, such as "How much Campari is left". */
  label: string;
  /** `sm` for a table row. */
  size?: 'md' | 'sm';
  disabled?: boolean;
}

/** Out · Low · Half · Most · Full, as one row of radio buttons (arrow keys move along it). */
export default function StockPicker({ value, onChange, label, size = 'md', disabled = false }: Props) {
  const name = useId();
  return (
    <div role="radiogroup" aria-label={label} className={`stock-picker stock-picker--${size}`}>
      {STOCK_LEVELS.map(level => (
        <label key={level.value} className="stock-picker-option">
          <input
            type="radio"
            name={name}
            checked={value === level.value}
            disabled={disabled}
            onChange={() => onChange(level.value)}
          />
          <span>{level.label}</span>
        </label>
      ))}
    </div>
  );
}
