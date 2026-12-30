import type { ReactNode } from 'react';
import type { GarnishType, GlassType } from '../../types/cocktails';

/*
 * The garnishes, drawn on GlassIcon's 40×40 grid in its style. Each is one drawing that sits where
 * the glass has a place for it (SEATS), so a new glass needs only its measurements.
 */

interface Seat {
  /** The rim: its left and right ends, and its height. */
  rim: [left: number, right: number, y: number];
  /** The top of the drink: its left and right ends, and its height. */
  surface: [left: number, right: number, y: number];
  /** The bottom of the drink. */
  bottom: number;
  /** How far the side leans in for each step down from the rim. */
  lean: number;
  /** A short strip of peel: its foot just under the surface, its tip a little over the rim, how far
   *  it bows, and its width. */
  peel: [footX: number, footY: number, tipX: number, tipY: number, bow: number, width: number];
}

// A Record, so a glass added to GLASSES without a seat fails the type check.
const SEATS: Record<GlassType, Seat> = {
  rocks: { rim: [9, 31, 12], surface: [10.1, 29.9, 22.5], bottom: 33.4, lean: 0.08, peel: [16.9, 25.5, 29, 7.2, 2, 7.4] },
  old_fashioned: { rim: [8, 32, 14], surface: [8.6, 31.4, 21], bottom: 29.5, lean: 0.06, peel: [16.6, 24, 29.1, 9.2, 1.8, 7.2] },
  martini: { rim: [7, 33, 8], surface: [10.5, 29.5, 11.5], bottom: 21, lean: 0.97, peel: [20.2, 14.5, 29.8, 3.2, 0.4, 5.4] },
  coupe: { rim: [7, 33, 12], surface: [8.3, 31.7, 14.5], bottom: 21.8, lean: 0.12, peel: [16, 17.5, 27.8, 7.2, 1.1, 6] },
  nick_nora: { rim: [11.8, 28.2, 5], surface: [12.4, 27.6, 8.6], bottom: 18.4, lean: 0, peel: [19, 11.6, 25.9, 0.2, 0.8, 5.6] },
  champagne_flute: { rim: [15, 25, 4], surface: [14.85, 25.15, 10], bottom: 22.6, lean: 0, peel: [19.9, 13, 24, -0.8, 0.3, 4.4] },
  collins: { rim: [12.5, 27.5, 4], surface: [13, 27, 12], bottom: 33.4, lean: 0.04, peel: [20, 15, 26.1, -0.8, 0.9, 5.8] },
  shot: { rim: [13, 27, 18], surface: [13.5, 26.5, 23], bottom: 29.5, lean: 0.08, peel: [17.8, 26, 25.5, 13.2, 1, 5] },
  glencairn: { rim: [15, 25, 9], surface: [10.2, 29.8, 19.6], bottom: 28, lean: 0, peel: [16.7, 22.6, 23.6, 4.2, 1, 4.8] },
  hurricane: { rim: [12.6, 27.4, 10], surface: [13.6, 26.4, 12.4], bottom: 33, lean: 0.42, peel: [20.2, 15.4, 25.4, 5.2, 0.1, 4.4] },
  tiki_mug: { rim: [12.8, 27.2, 6.4], surface: [13.5, 26.5, 6.4], bottom: 36.8, lean: -0.03, peel: [20.2, 9.4, 24, 1.6, 0.4, 5.8] },
  irish_coffee: { rim: [10.5, 24.5, 7], surface: [10.4, 24.6, 13], bottom: 27, lean: 0, peel: [17.4, 16, 23.1, 2.2, 0.9, 5.6] },
};

/** Where in the drawing of a glass each part of its garnish goes. */
export interface GarnishLayers {
  /** Behind everything: what stands in the drink, or comes out of a mug nobody can see into. */
  behind?: ReactNode;
  /** On the drink, under any ice. */
  onDrink?: ReactNode;
  /** In the glass, over any ice and under its outline. */
  inGlass?: ReactNode;
  /** In front of the glass. */
  front?: ReactNode;
  /** How far above the grid it reaches. The whole drink is drawn smaller to make room. */
  top: number;
}

const ink = (width: number) => ({
  stroke: 'var(--glass-ink)', strokeWidth: width, strokeLinecap: 'round', strokeLinejoin: 'round',
} as const);
const at = (x: number, y: number, more = '') => `translate(${x} ${y}) ${more}`.trim();
const round = (n: number) => Math.round(n * 100) / 100;
/** `count` + 1 things in a row from `from` to `to`. */
const spread = <T,>(from: number, to: number, count: number, draw: (x: number, i: number) => T) =>
  Array.from({ length: count + 1 }, (_, i) => draw(round(from + ((to - from) * i) / count), i));

/** Draws the drink in its glass, in its own color or another. */
type Pour = (fill?: string) => ReactNode;

type Citrus = 'orange' | 'lemon' | 'lime';

const wheel = (fruit: Citrus) => (
  <>
    <circle r="5.4" fill={`var(--garnish-${fruit})`} {...ink(1.3)} />
    <circle r="3.9" fill={`var(--garnish-${fruit}-flesh)`} />
    <path d="M0 -3.7 V3.7 M-3.2 -1.85 L3.2 1.85 M-3.2 1.85 L3.2 -1.85" stroke={`var(--garnish-${fruit})`} strokeWidth=".9" />
  </>
);

/** A broad strip of peel standing in the drink: a cut foot, a pointed tip, pith along one edge. */
function peel(glass: GlassType, fruit: Citrus, id: string, pour?: Pour) {
  const [x, y, tipX, tipY, bow, width] = SEATS[glass].peel;
  const length = Math.hypot(tipX - x, tipY - y);
  const [ux, uy] = [(tipX - x) / length, (tipY - y) / length];
  const h = width / 2;
  /** `t` of the way from foot to tip, `off` to the side. */
  const point = (t: number, off: number) => [round(x + ux * length * t - uy * off), round(y + uy * length * t + ux * off)];
  const p = (t: number, off: number) => point(t, off).join(' ');
  const inner = `M${p(0.03, -h * 0.62)} C${p(0.3, bow - h * 1.05)} ${p(0.62, bow - h * 0.95)} ${p(1, 0)}`;
  const outline = `${inner} C${p(0.8, bow + h * 1.1)} ${p(0.4, bow + h * 1.45)} ${p(-0.03, h * 0.8)} Q${p(-0.075, h * 0.1)} ${p(0.03, -h * 0.62)} Z`;
  return (
    <>
      <clipPath id={id}><path d={outline} /></clipPath>
      <path d={outline} fill={`var(--garnish-${fruit})`} />
      <g clipPath={`url(#${id})`}>
        <path d={inner} fill="none" stroke="var(--garnish-pith)" strokeWidth="2.7" />
        {[[0.2, -0.1], [0.3, 0.42], [0.44, 0], [0.55, 0.5], [0.68, 0.12]].map(([t, off]) => {
          const [cx, cy] = point(t, bow * 3.6 * t * (1 - t) + off * h);
          return <circle key={t} cx={cx} cy={cy} r=".45" fill={`var(--garnish-${fruit}-pore)`} />;
        })}
        {/* The part under the surface, seen through the drink */}
        <g opacity=".32">{pour?.()}</g>
      </g>
      <path d={outline} fill="none" {...ink(1.2)} />
    </>
  );
}

/** A cherry sitting in the drink, its stem over the rim. */
export const cherry = (transform: string) => (
  <g transform={transform}>
    <path d="M.6 -2.4 Q1.4 -7.8 6 -9.8" fill="none" {...ink(1.5)} />
    <circle r="3" fill="var(--glass-cherry)" {...ink(1.3)} />
  </g>
);

const leaf = (key: number, x: number, y: number, angle: number, scale: number) => (
  <g key={key} transform={at(x, y, `rotate(${angle}) scale(${scale})`)}>
    <path d="M0 0 C-3 -2 -2.8 -5.6 0 -7.6 C2.8 -5.6 3 -2 0 0 Z" fill="var(--glass-leaf)" {...ink(1.2 / scale)} />
    <path d="M0 -1.2 V-5" fill="none" {...ink(0.7)} />
  </g>
);

const berry = (transform: string) => (
  <g transform={transform}>
    <g fill="var(--garnish-berry)" {...ink(1)}>
      {[[-1.9, 1.3], [1.9, 1.3], [0, 2.2], [-1.3, -0.9], [1.3, -0.9]].map(([x, y]) => <circle key={`${x} ${y}`} cx={x} cy={y} r="1.7" />)}
    </g>
    {[-48, 48].map((angle, i) => leaf(i, 0, -1.6, angle, 0.42))}
  </g>
);

const olive = (
  <>
    <path d="M-3.6 4 L8.6 -9" fill="none" {...ink(1.4)} />
    <circle cx="8.8" cy="-9.2" r="1.1" fill="var(--glass-ink)" />
    <g transform="rotate(-47)">
      <ellipse rx="3.7" ry="2.9" fill="var(--glass-garnish)" {...ink(1.3)} />
      <circle cx="-2" r="1" fill="var(--garnish-pimento)" />
    </g>
  </>
);

/** A pineapple wedge slotted onto the right of the rim: leaves, flesh, then the rind on top. */
export const pineapple = (transform: string) => (
  <g transform={transform} stroke="var(--glass-ink)" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
    <path
      d="M25 4.4 Q23 3 23.2 .8 Q25 1.2 26 2.6 Q26 .8 27.4 -.4 Q28.8 .8 28.5 2.6 Q29.8 1.4 31.4 1.6 Q31 3.6 29 4.4 Z"
      fill="var(--glass-leaf)"
    />
    <path d="M21.6 5 Q27 2 32.4 5 L27 15.4 Z" fill="var(--glass-pineapple)" />
    <path d="M21.6 5 Q27 2 32.4 5 L31.3 7.2 Q27 4.8 22.7 7.2 Z" fill="var(--glass-rind)" />
  </g>
);

/** Sugar or salt: dots over the top of the glass, thinning out downwards and never above the rim. */
function sugar({ rim: [left, right, y], lean }: Seat) {
  const rows = [{ down: 1.9, nudge: -0.05, gap: 2 }, { down: 3.4, nudge: 0.45, gap: 2.05 }, { down: 4.9, nudge: 0, gap: 3.1 }];
  return rows.map(({ down, nudge, gap }) => {
    const from = left + lean * down + 1.5;
    const to = left + right - from;
    const count = Math.max(2, Math.round((to - from) / gap));
    return spread(from, to, count, (x, i) => (
      <circle
        key={`${down} ${i}`} cx={i && i < count ? x + nudge : x} cy={round(y + down + (i % 2 ? 0.25 : -0.2))}
        r={i % 3 ? 0.62 : 0.5} fill="var(--garnish-white)"
      />
    ));
  });
}

/**
 * A garnish on a glass.
 * @param pour draws the drink, for what is seen through it or lies on it
 * @param id unique on the page, for the clip paths
 */
export function garnishLayers(garnish: GarnishType, glass: GlassType, pour: Pour, id: string): GarnishLayers {
  const seat = SEATS[glass];
  const [left, right, rim] = seat.rim;
  const [from, to, surface] = seat.surface;
  const width = right - left;
  const middle = (left + right) / 2;
  const mug = glass === 'tiki_mug';
  // The Irish coffee glass has its handle on the right.
  const [edge, flip] = glass === 'irish_coffee' ? [left + 0.8, 'scale(-1 1)'] : [right - 0.8, ''];
  /** Something floating to the right of the middle. */
  const float = (art: (transform: string) => ReactNode, y: number, height: number): GarnishLayers => ({
    [mug ? 'behind' : 'front']: art(at(round(middle + Math.min(4, width * 0.17)), round(y))), top: y - height,
  });

  switch (garnish) {
    case 'none':
      return { top: 0 };
    case 'orange_wheel':
    case 'lemon_wheel':
    case 'lime_wheel':
      return { front: <g transform={at(edge, rim - 0.6)}>{wheel(garnish.split('_')[0] as Citrus)}</g>, top: rim - 7.4 };
    case 'orange_peel':
    case 'lemon_peel': {
      const art = peel(glass, garnish.split('_')[0] as Citrus, id, mug ? undefined : pour);
      return { [mug ? 'behind' : 'inGlass']: art, top: seat.peel[3] - 1.6 };
    }
    case 'cherry':
      return float(cherry, mug ? rim - 1.2 : surface + 1.2, 10.5);
    case 'berry':
      return float(berry, mug ? rim - 2.2 : surface + 0.6, 5);
    case 'olive': {
      const y = mug ? rim - 1.5 : Math.min(surface + 1.5, rim + 7);
      return { [mug ? 'behind' : 'front']: <g transform={at(middle + 1, y)}>{olive}</g>, top: y - 10.5 };
    }
    case 'pineapple':
      return {
        front: <g transform={at(edge, rim, flip)}>{pineapple('scale(.86) rotate(12) translate(-27 -10)')}</g>,
        top: rim - 10,
      };
    case 'herb': {
      const y = Math.max(rim - 1.4, surface - 10);
      return {
        behind: (
          <g transform={at(round(middle + width * 0.14), y)}>
            <path d={`M0 ${round(surface + 4 - y)} L.6 -3`} fill="none" {...ink(1.5)} />
            {[[0.2, 1.2, -68, 0.86], [0.4, 1.2, 68, 0.86], [0.4, -1.6, -32, 0.9], [0.6, -1.6, 34, 0.9], [0.5, -2.6, 0, 0.85]]
              .map(([x, dy, angle, scale], i) => leaf(i, x, dy, angle, scale))}
          </g>
        ),
        top: y - 11.1,
      };
    }
    case 'cinnamon': {
      const reach = surface - rim;   // down into the drink
      return {
        behind: (
          <g transform={at(round(middle + width * 0.2), rim, 'rotate(16)')}>
            <rect x="-1.9" y="-8" width="3.8" height={reach + 14} rx="1" fill="var(--garnish-cinnamon)" {...ink(1.2)} />
            <path d={`M0 -6 V${reach + 3}`} stroke="var(--garnish-spice)" strokeWidth=".9" />
            <ellipse cy="-8" rx="1.9" ry="1" fill="var(--garnish-cinnamon-end)" {...ink(1)} />
          </g>
        ),
        top: rim - 9.5,
      };
    }
    case 'spice': {
      const count = Math.max(3, Math.round((to - from - 2.4) / 2.5));
      return {
        front: spread(from + 1.2, to - 1.2, count, (x, i) => (
          <circle
            key={i} cx={x} cy={round(mug ? rim - 1.7 : surface - 0.3)} r={[0.8, 0.65, 0.75][i % 3]}
            fill={i % 2 ? 'var(--garnish-spice-light)' : 'var(--garnish-spice)'}
          />
        )),
        top: rim - 2.5,
      };
    }
    case 'coffee_beans': {
      const y = mug ? rim - 1.4 : surface + 0.6;
      return {
        front: [[-3.5, 0.3, -24], [3.5, 0.3, 24], [0, -0.5, 0]].map(([dx, dy, angle]) => (
          <g key={dx} transform={at(round(middle + dx * Math.min(1, width / 14)), round(y + dy), `rotate(${angle})`)}>
            <ellipse rx="2.1" ry="1.5" fill="var(--drink-coffee)" {...ink(1)} />
            <path d="M-1.3 0 H1.3" stroke="var(--garnish-cinnamon-end)" strokeWidth=".6" />
          </g>
        )),
        top: rim - 4,
      };
    }
    case 'cream': {
      if (mug) {
        return {
          behind: <path d={`M${left + 1.4} ${rim} V${rim - 2.6} H${right - 1.4} V${rim} Z`} fill="var(--garnish-white)" {...ink(1.3)} />,
          top: rim - 3.4,
        };
      }
      const depth = Math.min(5, (seat.bottom - surface) * 0.42);
      return {
        onDrink: (
          <>
            <clipPath id={id}><rect y={surface - 1} width="40" height={round(1 + depth)} /></clipPath>
            <g clipPath={`url(#${id})`}>{pour('var(--garnish-white)')}</g>
          </>
        ),
        top: 0,
      };
    }
    case 'rim':
      return { front: sugar(seat), top: 0 };
  }
}
