import type { ReactNode } from 'react';
import { GLASS_LABELS, type GlassType } from '../../types/cocktails';
import './GlassIcon.css';

/*
 * Every glass on one 40×40 grid, in the redesign's style (design/redesign-spec.md, Glasses):
 * a near-black ink outline with round caps, a line across the rim, and a flat liquid fill.
 * No gradients and no drop shadow. Each glass sits roughly between y=4 and y=36, so any of
 * them centres in a circle or tile without per-glass nudging.
 *
 * Colours come from theme tokens (--glass-* in styles/theme.css); a caller can pass `liquid`
 * to tint one drink, from DRINK_COLORS (drinkVar in utils/drinkColors.ts).
 */

interface Shape {
  /** The drink, drawn first so the outline sits on top. */
  liquid: string;
  /** Outline strokes: the body, then the rim across the top, then stems and feet. */
  lines: string[];
  /** Anything else: ice, an olive, a face. Drawn under the outline. */
  extra?: () => ReactNode;
  /** A garnish on the rim, drawn last so it sits in front of the glass. */
  garnish?: () => ReactNode;
  /** An opaque glass's own colour, when it isn't given one. */
  body?: string;
}

const ICE = (x: number, y: number, r = 0) => (
  <rect
    key={`${x}-${y}`} x={x} y={y} width="6.5" height="6.5" rx="1.4"
    transform={`rotate(${r} ${x + 3.25} ${y + 3.25})`}
    fill="var(--glass-ice)" stroke="var(--glass-ink)" strokeWidth="1"
  />
);

/** A pineapple wedge slotted onto the right of the rim: leaves, flesh, then the rind on top. */
const PINEAPPLE = () => (
  <g
    transform="translate(26.5 15) scale(.86) translate(-26.5 -15) rotate(12 27 8)"
    stroke="var(--glass-ink)" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"
  >
    <path
      d="M25 4.4 Q23 3 23.2 .8 Q25 1.2 26 2.6 Q26 .8 27.4 -.4 Q28.8 .8 28.5 2.6 Q29.8 1.4 31.4 1.6 Q31 3.6 29 4.4 Z"
      fill="var(--glass-leaf)"
    />
    <path d="M21.6 5 Q27 2 32.4 5 L27 15.4 Z" fill="var(--glass-pineapple)" />
    <path d="M21.6 5 Q27 2 32.4 5 L31.3 7.2 Q27 4.8 22.7 7.2 Z" fill="var(--glass-rind)" />
  </g>
);

/** A cherry sitting in the drink, its stem over the rim. */
const CHERRY = () => (
  <g stroke="var(--glass-ink)" strokeLinecap="round">
    <path d="M24.6 13.4 Q25.4 8 30 6" fill="none" strokeWidth="1.5" />
    <circle cx="24" cy="15.8" r="3" fill="var(--glass-cherry)" strokeWidth="1.3" />
  </g>
);

const SHAPES: Record<GlassType, Shape> = {
  rocks: {
    liquid: 'M10.1 22.5 L10.9 32 Q11.2 33.4 13 33.4 L27 33.4 Q28.8 33.4 29.1 32 L29.9 22.5 Z',
    lines: ['M9 12 L10.6 32 Q11 34 13 34 L27 34 Q29 34 29.4 32 L31 12', 'M9 12 L31 12'],
    // One large cube, flat on the bottom and just breaking the surface. Any bigger and it
    // reads as a glass inside the glass at list size.
    extra: () => (
      <rect
        x="14" y="20.4" width="12" height="12" rx="2"
        fill="var(--glass-ice)" stroke="var(--glass-ink)" strokeWidth="1"
      />
    ),
  },
  old_fashioned: {
    liquid: 'M8.6 21 L9.1 29.5 L30.9 29.5 L31.4 21 Z',
    lines: ['M8 14 L9.2 34 L30.8 34 L32 14', 'M8 14 L32 14', 'M9.05 29.5 L30.95 29.5'],
  },
  martini: {
    liquid: 'M10.5 11.5 L20 21 L29.5 11.5 Z',
    lines: ['M7 8 L20 21.5 L33 8', 'M7 8 L33 8', 'M20 21.5 L20 33', 'M13 34 L27 34'],
    extra: () => <circle cx="23" cy="13.5" r="2" fill="var(--glass-garnish)" stroke="var(--glass-ink)" strokeWidth="1" />,
  },
  coupe: {
    liquid: 'M8.3 14.5 Q9.8 21.8 20 21.8 Q30.2 21.8 31.7 14.5 Z',
    lines: ['M7 12 Q7 23 20 23 Q33 23 33 12', 'M7 12 L33 12', 'M20 23 L20 33', 'M13 34 L27 34'],
    garnish: CHERRY,
  },
  nick_nora: {
    // A small bowl set high on a long stem, or it reads as a wine glass.
    liquid: 'M12.4 8.6 C12.5 14 14 18.4 20 18.4 C26 18.4 27.5 14 27.6 8.6 Z',
    lines: ['M11.8 5 C11.4 13 12.6 19.5 20 19.5 C27.4 19.5 28.6 13 28.2 5', 'M11.8 5 L28.2 5', 'M20 19.5 L20 33.5', 'M13.5 34.5 L26.5 34.5'],
  },
  champagne_flute: {
    liquid: 'M14.85 10 Q14.7 20 20 22.6 Q25.3 20 25.15 10 Z',
    lines: ['M15 4 Q14 20.5 20 24 Q26 20.5 25 4', 'M15 4 L25 4', 'M20 24 L20 33', 'M14.5 34 L25.5 34'],
  },
  collins: {
    liquid: 'M13 12 L13.9 33.4 L26.1 33.4 L27 12 Z',
    lines: ['M12.5 4 L13.6 33 Q13.7 34.5 15 34.5 L25 34.5 Q26.3 34.5 26.4 33 L27.5 4', 'M12.5 4 L27.5 4'],
    extra: () => [ICE(15, 14, -10), ICE(18.5, 21, 12), ICE(15.5, 27, -4)],
  },
  shot: {
    liquid: 'M13.5 23 L14 29.5 L26 29.5 L26.5 23 Z',
    lines: ['M13 18 L14.2 34 L25.8 34 L27 18', 'M13 18 L27 18', 'M14 29.5 L26 29.5'],
  },
  glencairn: {
    liquid: 'M10.2 19.6 C9.8 20.6 9.6 21.5 9.6 22.4 C9.6 25.7 14 28 20 28 C26 28 30.4 25.7 30.4 22.4 C30.4 21.5 30.2 20.6 29.8 19.6 Z',
    lines: [
      'M15.6 9 C15.6 11 15.2 12 14 13.4 C11.2 16.4 9.6 19.4 9.6 22.4 C9.6 25.7 14 28 20 28 C26 28 30.4 25.7 30.4 22.4 C30.4 19.4 28.8 16.4 26 13.4 C24.8 12 24.4 11 24.4 9',
      'M15 9 L25 9', 'M18 28 L17.8 33 M22 28 L22.2 33', 'M11.6 34.6 Q20 36.6 28.4 34.6',
    ],
  },
  hurricane: {
    // Shorter than the other tall glasses, to leave room for the garnish.
    liquid: 'M13.6 12.4 C14.6 13.9 15.8 15 16 16.8 C16.3 19.6 11.4 21.8 11.4 26.2 C11.4 30.2 15 33 20 33 C25 33 28.6 30.2 28.6 26.2 C28.6 21.8 23.7 19.6 24 16.8 C24.2 15 25.4 13.9 26.4 12.4 Z',
    lines: [
      'M12.6 10 C13.2 12.6 15.7 14.2 16 16.8 C16.3 19.6 11.4 21.8 11.4 26.2 C11.4 30.2 15 33 20 33 C25 33 28.6 30.2 28.6 26.2 C28.6 21.8 23.7 19.6 24 16.8 C24.3 14.2 26.8 12.6 27.4 10',
      'M12.6 10 L27.4 10', 'M20 33 L20 35.4', 'M13.4 36 L26.6 36',
    ],
    garnish: PINEAPPLE,
  },
  tiki_mug: {
    // Opaque ceramic: the body is glazed clay rather than a drink behind glass.
    body: 'var(--glass-clay)',
    liquid: 'M12.8 6.4 C11.5 14.4 11.5 28.8 12.8 36.8 L27.2 36.8 C28.5 28.8 28.5 14.4 27.2 6.4 Z',
    lines: [
      'M12.8 6.4 C11.5 14.4 11.5 28.8 12.8 36.8 L27.2 36.8 C28.5 28.8 28.5 14.4 27.2 6.4',
      'M12.8 6.4 L27.2 6.4',
      'M14.8 13.2 Q17.2 11.2 19.4 13.2 M20.6 13.2 Q22.8 11.2 25.2 13.2',
      'M20 15 V21.2 M17.8 22.4 Q20 20.4 22.2 22.4',
      'M14.8 25.6 H25.2 V30 H14.8 Z M17.4 25.6 V30 M20 25.6 V30 M22.6 25.6 V30',
    ],
    extra: () => (
      <path
        d="M15.2 16.4 Q17 14.9 18.9 16.4 Q17 17.9 15.2 16.4 Z M21.1 16.4 Q23 14.9 24.8 16.4 Q23 17.9 21.1 16.4 Z"
        fill="var(--glass-ink)"
      />
    ),
  },
  irish_coffee: {
    // Left of centre, to leave room for the handle.
    liquid: 'M10.4 13 C9.6 15.5 9.8 18 10 20 C10.5 25.2 13 27 17.5 27 C22 27 24.5 25.2 25 20 C25.2 18 25.4 15.5 24.6 13 Z',
    lines: [
      'M10.5 7 C11.5 12 8.6 15 9 20 C9.5 26 12.6 28 17.5 28 C22.4 28 25.5 26 26 20 C26.4 15 23.5 12 24.5 7',
      'M10.5 7 L24.5 7', 'M17.5 28 L17.5 33.5', 'M11 34.5 L24 34.5',
      'M24.6 11.4 C31 8.6 34.4 12.6 33.4 17 C32.6 20.8 29.4 22 26 21',
    ],
  },
};

interface GlassIconProps {
  glass: GlassType | null | undefined;
  /** Rendered width and height in px, or '100%' to fill the box it's in. */
  size?: number | '100%';
  /** Show the glass's name on hover. Off where the name would be noise, as in an avatar. */
  tooltip?: boolean;
  /** The drink's colour, or the glaze of an opaque glass; defaults to the theme's. */
  liquid?: string;
}

export default function GlassIcon({ glass, size = 50, tooltip = true, liquid }: GlassIconProps) {
  if (!glass) return null;
  const shape = SHAPES[glass];
  if (!shape) return null;
  const fill = liquid ?? shape.body ?? 'var(--glass-liquid)';
  const title = tooltip ? GLASS_LABELS[glass] : undefined;
  return (
    <span className="glass-icon" title={title} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
        <path d={shape.liquid} fill={fill} />
        {shape.extra?.()}
        <g fill="none" stroke="var(--glass-ink)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          {shape.lines.map(d => <path key={d} d={d} />)}
        </g>
        {shape.garnish?.()}
      </svg>
    </span>
  );
}
