import type { ReactNode } from 'react';
import type { GlassType } from '../../types/cocktails';
import './GlassIcon.css';

/*
 * Every glass on one 40×40 grid, in the redesign's style (design/redesign-spec.md, Glasses):
 * a near-black ink outline with round caps, a line across the rim, and a flat liquid fill.
 * No gradients and no drop shadow. Each glass sits roughly between y=4 and y=36, so any of
 * them centres in a circle or tile without per-glass nudging.
 *
 * Colours come from theme tokens (--glass-ink, --glass-liquid, --glass-clay); a caller can
 * pass `liquid` to tint one drink.
 */

interface Shape {
  /** The drink, drawn first so the outline sits on top. */
  liquid: string;
  /** Outline strokes: the body, then the rim across the top, then stems and feet. */
  lines: string[];
  /** Anything else: ice, a garnish, a ceramic body. */
  extra?: (liquid: string) => ReactNode;
}

const ICE = (x: number, y: number, r = 0) => (
  <rect
    key={`${x}-${y}`} x={x} y={y} width="6.5" height="6.5" rx="1.4"
    transform={`rotate(${r} ${x + 3.25} ${y + 3.25})`}
    fill="#fff" fillOpacity="0.75" stroke="var(--glass-ink)" strokeWidth="1"
  />
);

const SHAPES: Record<GlassType, Shape> = {
  rocks: {
    liquid: 'M9.8 20 L10.9 32 Q11.2 33.4 13 33.4 L27 33.4 Q28.8 33.4 29.1 32 L30.2 20 Z',
    lines: ['M9 12 L10.6 32 Q11 34 13 34 L27 34 Q29 34 29.4 32 L31 12', 'M9 12 L31 12'],
    extra: () => [ICE(13.5, 16.5, -12), ICE(20, 18, 10)],
  },
  old_fashioned: {
    liquid: 'M8.6 21 L9.1 29.5 L30.9 29.5 L31.4 21 Z',
    lines: ['M8 14 L9.2 34 L30.8 34 L32 14', 'M8 14 L32 14', 'M9.05 29.5 L30.95 29.5'],
    extra: () => ICE(16.5, 18.5, 8),
  },
  martini: {
    liquid: 'M10.5 11.5 L20 21 L29.5 11.5 Z',
    lines: ['M7 8 L20 21.5 L33 8', 'M7 8 L33 8', 'M20 21.5 L20 33', 'M13 34 L27 34'],
    extra: () => <circle cx="23" cy="13.5" r="2" fill="#9DBF5E" stroke="var(--glass-ink)" strokeWidth="1" />,
  },
  coupe: {
    liquid: 'M8.3 14.5 Q9.8 21.8 20 21.8 Q30.2 21.8 31.7 14.5 Z',
    lines: ['M7 12 Q7 23 20 23 Q33 23 33 12', 'M7 12 L33 12', 'M20 23 L20 33', 'M13 34 L27 34'],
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
    liquid: 'M12.6 21 C11.6 23 11.2 24.6 11.2 26 C11.2 30.4 14.8 33 20 33 C25.2 33 28.8 30.4 28.8 26 C28.8 24.6 28.4 23 27.4 21 Z',
    lines: [
      'M12.4 4 C13.2 7.2 15.6 9.6 16 12.8 C16.4 16.4 11.2 19.6 11.2 24.8 C11.2 29.2 14.8 33 20 33 C25.2 33 28.8 29.2 28.8 24.8 C28.8 19.6 23.6 16.4 24 12.8 C24.4 9.6 26.8 7.2 27.6 4',
      'M12.4 4 L27.6 4', 'M20 33 L20 35.4', 'M13.4 36 L26.6 36',
    ],
  },
  tiki_mug: {
    // Opaque ceramic: the body is glazed clay rather than a drink behind glass.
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
};

const GLASS_LABELS: Record<GlassType, string> = {
  rocks: 'Rocks',
  old_fashioned: 'Old Fashioned',
  martini: 'Martini',
  coupe: 'Coupe',
  champagne_flute: 'Champagne Flute',
  collins: 'Collins',
  shot: 'Shot',
  glencairn: 'Glencairn',
  hurricane: 'Hurricane',
  tiki_mug: 'Tiki Mug',
};

interface GlassIconProps {
  glass: GlassType | null | undefined;
  /** Rendered width and height in px. */
  size?: number;
  /** Show the glass's name on hover. Off where the name would be noise, as in an avatar. */
  tooltip?: boolean;
  /** The drink's colour; defaults to the theme's --glass-liquid. */
  liquid?: string;
}

export default function GlassIcon({ glass, size = 50, tooltip = true, liquid }: GlassIconProps) {
  if (!glass) return null;
  const shape = SHAPES[glass];
  if (!shape) return null;
  const fill = glass === 'tiki_mug' ? 'var(--glass-clay)' : (liquid ?? 'var(--glass-liquid)');
  const title = tooltip ? GLASS_LABELS[glass] : undefined;
  return (
    <span className="glass-icon" title={title} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
        <path d={shape.liquid} fill={fill} />
        {shape.extra?.(fill)}
        <g fill="none" stroke="var(--glass-ink)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          {shape.lines.map(d => <path key={d} d={d} />)}
        </g>
      </svg>
    </span>
  );
}
