import { useRef } from 'react';
import type { KeyboardEvent } from 'react';

/**
 * Buttons that work as a radio group: Tab enters at the chosen one, the arrow keys move the
 * choice, Home and End jump to either end.
 */
export function useRadioTiles<T extends string>(values: readonly T[], value: T, onChange: (value: T) => void) {
  const tiles = useRef<(HTMLButtonElement | null)[]>([]);
  const current = Math.max(0, values.indexOf(value));

  const choose = (index: number) => {
    const i = (index + values.length) % values.length;
    onChange(values[i]);
    tiles.current[i]?.focus();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (step) { e.preventDefault(); choose(current + step); }
    else if (e.key === 'Home') { e.preventDefault(); choose(0); }
    else if (e.key === 'End') { e.preventDefault(); choose(values.length - 1); }
  };

  return {
    group: { role: 'radiogroup', onKeyDown },
    tile: (i: number) => ({
      ref: (el: HTMLButtonElement | null) => { tiles.current[i] = el; },
      type: 'button',
      role: 'radio',
      'aria-checked': i === current,
      tabIndex: i === current ? 0 : -1,
      onClick: () => choose(i),
    } as const),
  };
}
