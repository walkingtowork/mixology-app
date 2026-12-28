import { useId } from 'react';
import type { DrinkColor, StockLevel } from '../../types/cocktails';
import { drinkVar } from '../../utils/drinkColors';

interface Props {
  /** How full it's drawn: 0 (empty) to 100 (full). */
  level: StockLevel;
  /** What's in it; the plain amber if left out. */
  color?: DrinkColor;
  /** Height in px; the width follows. */
  size?: number;
}

/**
 * A bottle filled to its stock level, in the glasses' ink-and-liquid style. Decoration only:
 * wherever it appears, the level is also given in words.
 */
export default function Bottle({ level, color, size = 64 }: Props) {
  const clip = useId();
  // The body runs from y=34 to y=94; the liquid rises from the bottom.
  const top = 94 - (60 * level) / 100;
  const outline = 'M23 4H37V24C37 28 48 30 48 40V90C48 93 46 95 43 95H17C14 95 12 93 12 90V40C12 30 23 28 23 24Z';
  return (
    <svg width={(size * 60) / 100} height={size} viewBox="0 0 60 100" aria-hidden="true" className="bottle">
      <defs>
        <clipPath id={clip}><path d={outline} /></clipPath>
      </defs>
      <path d={outline} fill="var(--surface)" />
      {level > 0 && <rect x="0" y={top} width="60" height={100 - top} fill={drinkVar(color) ?? 'var(--glass-liquid)'} clipPath={`url(#${clip})`} />}
      <rect x="18" y="56" width="24" height="18" rx="4" fill="var(--surface)" stroke="var(--glass-ink)" strokeWidth="3" />
      <path d={outline} fill="none" stroke="var(--glass-ink)" strokeWidth="4" strokeLinejoin="round" />
      <path d="M21 4H39" stroke="var(--glass-ink)" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}
