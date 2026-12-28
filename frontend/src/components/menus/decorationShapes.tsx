/*
 * The pieces the menu art is drawn from (MenuDecorations.tsx), in the glasses' style: an ink
 * outline with round caps, and flat fills. Everything sits on one 220×220 grid.
 *
 * Colours are written out here, not taken from the theme: a picture keeps its own colours, as the
 * menu around it does (menuPalettes.ts). Only the ink is the theme's, shared with the glasses.
 */
import type { ReactNode } from 'react';

const INK = 'var(--glass-ink)';
/** The outline's width on the 220 grid, whatever the size of the piece. */
const OUTLINE = 2.4;

/** The drawing itself. Pieces inherit the ink outline, and say so when they want something else. */
export function Drawing({ size, children }: { size: number; children: ReactNode }) {
  return (
    <svg
      width={size} height={size} viewBox="0 0 220 220" aria-hidden="true" focusable="false"
      fill="none" stroke={INK} strokeWidth={OUTLINE} strokeLinecap="round" strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

export interface PlaceProps { x: number; y: number; angle?: number; scale?: number }

/** Puts a piece somewhere, turned and scaled, keeping its outline the same width as the rest. */
export function Place({ x, y, angle = 0, scale = 1, children }: PlaceProps & { children: ReactNode }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle}) scale(${scale})`} strokeWidth={OUTLINE / scale}>
      {children}
    </g>
  );
}

/** A branch, twig or stem: colour on a wider line of ink. */
export function Branch({ d, width = 6, color = '#7A4C3A' }: { d: string; width?: number; color?: string }) {
  return (
    <>
      <path d={d} strokeWidth={width + 4.4} />
      <path d={d} stroke={color} strokeWidth={width} />
    </>
  );
}

/** A four-pointed twinkle. */
export function Sparkle({ x, y, r, fill }: { x: number; y: number; r: number; fill: string }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${r})`} fill={fill} stroke="none"
      d="M0 -1 Q.12 -.12 1 0 Q.12 .12 0 1 Q-.12 .12 -1 0 Q-.12 -.12 0 -1 Z"
    />
  );
}

/** A plain pointed leaf, growing to the right from its stem. */
export function Leaf({ fill, ...place }: PlaceProps & { fill: string }) {
  const { scale = 1 } = place;
  return (
    <Place {...place}>
      <path d="M0 0 C8 -13 28 -15 42 0 C28 13 8 11 0 0 Z" fill={fill} />
      <path d="M4 0 H32" strokeWidth={1.4 / scale} />
    </Place>
  );
}

const LEAFLETS = [9, 8, 7, 6, 5, 4, 3, 2, 1].map(i => i / 9);

/** A palm frond, growing to the right from its stem. */
export function Frond({ length, fill, ...place }: PlaceProps & { length: number; fill: string }) {
  return (
    <Place {...place}>
      {LEAFLETS.flatMap(along => [-1, 1].map(side => {
        const reach = length * (0.2 + 0.26 * Math.sin(Math.PI * (0.25 + along * 0.7)));
        return (
          <path
            key={`${along}${side}`} fill={fill} strokeWidth="2"
            transform={`translate(${length * along * 0.95} 0) rotate(${side * (62 - along * 30)})`}
            d={`M0 0 Q${reach * 0.45} -7 ${reach} 0 Q${reach * 0.45} 7 0 0 Z`}
          />
        );
      }))}
      <path d={`M0 0 H${length}`} strokeWidth="4" />
      <path d={`M0 0 H${length}`} stroke={fill} strokeWidth="1.4" />
    </Place>
  );
}

const PETALS = [0, 72, 144, 216, 288];
const STAMENS = [0, 60, 120, 180, 240, 300];

/** A five-petalled flower: ume and citrus blossom, or with one long stamen, a hibiscus. */
export function Flower({ r, fill, heart = '#FFD75E', hibiscus = false, ...place }: PlaceProps & {
  r: number; fill: string; heart?: string; hibiscus?: boolean;
}) {
  const stamen = `M0 0 Q${r * 0.3} ${-r * 0.35} ${r * 0.7} ${-r * 0.42}`;
  return (
    <Place {...place}>
      {PETALS.map(turn => (
        <path
          key={turn} transform={`rotate(${turn})`} fill={fill}
          d={`M0 0 C${-r * 0.8} ${-r * 0.4} ${-r * 0.62} ${-r * 1.12} 0 ${-r} C${r * 0.62} ${-r * 1.12} ${r * 0.8} ${-r * 0.4} 0 0 Z`}
        />
      ))}
      {hibiscus ? (
        <>
          <path d={stamen} strokeWidth="6" />
          <path d={stamen} stroke={heart} strokeWidth="2.6" />
          <circle cx={r * 0.74} cy={-r * 0.43} r="4" fill={heart} strokeWidth="1.8" />
        </>
      ) : STAMENS.map(turn => (
        <g key={turn} transform={`rotate(${turn})`}>
          <path d={`M0 0 V${-r * 0.42}`} strokeWidth="1.2" />
          <circle cy={-r * 0.45} r="1.7" fill={INK} stroke="none" />
        </g>
      ))}
      <circle r={r * 0.19} fill={heart} strokeWidth="1.8" />
    </Place>
  );
}

const SEGMENTS = [10, 55, 100, 145, 190, 235, 280, 325];

/** A round slice of citrus. */
export function CitrusSlice({ x, y, r, rind, flesh }: { x: number; y: number; r: number; rind: string; flesh: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={r} fill={rind} />
      <circle r={r * 0.84} fill="#FFF8E0" stroke="none" />
      {SEGMENTS.map(turn => (
        <path
          key={turn} transform={`rotate(${turn}) scale(${r * 0.76})`} fill={flesh} stroke="none"
          d="M0 -.12 L.3 -.88 Q0 -1.08 -.3 -.88 Z"
        />
      ))}
    </g>
  );
}

/** A whole lemon, lying on its side. */
export function Lemon(place: PlaceProps) {
  return (
    <Place {...place}>
      <path d="M-36 0 C-33 -7 -30 -10 -25 -15 C-12 -28 14 -28 26 -14 C30 -9 33 -6 38 0 C33 6 30 9 26 14 C14 28 -12 28 -25 15 C-30 10 -33 7 -36 0 Z" fill="#F9D93F" />
      <path d="M-14 -13 Q-4 -19 8 -17" stroke="#FFF6BE" strokeWidth="4" />
    </Place>
  );
}

/** A maple leaf of radius `scale`. Its stem starts at `x`, `y`, and the leaf hangs from there:
 *  `angle` 0 points straight up, 180 straight down. */
export function MapleLeaf({ fill, ...place }: PlaceProps & { fill: string }) {
  return (
    <Place {...place}>
      <path
        transform="translate(0 -1.35)" fill={fill}
        d="M0 -1 L.18 -.56 L.47 -.68 L.37 -.31 L.8 -.39 L.58 -.05 L.98 .15 L.55 .29 L.65 .57 L.25 .45 L.05 .55 L.05 1.35 L-.05 1.35 L-.05 .55 L-.25 .45 L-.65 .57 L-.55 .29 L-.98 .15 L-.58 -.05 L-.8 -.39 L-.37 -.31 L-.47 -.68 L-.18 -.56 Z"
      />
    </Place>
  );
}

/** A pumpkin, about 80 wide at scale 1. */
export function Pumpkin(place: PlaceProps) {
  return (
    <Place {...place}>
      <path d="M-3 -34 Q-4 -52 12 -54 L16 -46 Q7 -44 7 -34 Z" fill="#6E8F3E" />
      <ellipse cx="-25" rx="17" ry="34" fill="#D9601F" />
      <ellipse cx="25" rx="17" ry="34" fill="#D9601F" />
      <ellipse cx="-12" rx="18" ry="37" fill="#EE7B2B" />
      <ellipse cx="12" rx="18" ry="37" fill="#EE7B2B" />
      <ellipse rx="14" ry="39" fill="#FB9640" />
    </Place>
  );
}

export function Acorn(place: PlaceProps) {
  return (
    <Place {...place}>
      <path d="M-24 -8 C-26 24 -10 40 0 48 C10 40 26 24 24 -8 Z" fill="#C98236" />
      <path d="M-13 4 Q-13 18 -6 28" stroke="#EDB878" strokeWidth="4" />
      <path d="M-30 -6 Q-28 -32 0 -32 T30 -6 Q0 6 -30 -6 Z" fill="#7E5230" />
      <path d="M-3 -32 Q-4 -44 5 -46 L8 -41 Q3 -39 4 -32 Z" fill="#7E5230" />
      <path d="M-18 -14 L-10 -22 M-4 -10 L8 -22 M12 -10 L20 -18" stroke="#B58658" strokeWidth="2" />
    </Place>
  );
}

/** A pine branch, growing to the right. */
export function PineBranch({ length, ...place }: PlaceProps & { length: number }) {
  const needles = Array.from({ length: Math.floor(length / 5) + 1 }, (_, i) => {
    const [at, reach] = [i * 5, 22 * (1 - (i * 5 / length) * 0.55)];
    return `M${at} 0 l${reach * 0.75} ${reach} M${at} 0 l${reach * 0.75} ${-reach}`;
  });
  return (
    <Place {...place}>
      <path d={needles.join(' ')} strokeWidth="5" />
      {needles.map((d, i) => <path key={d} d={d} stroke={i % 2 ? '#5FAE76' : '#478F5E'} strokeWidth="2.8" />)}
      <path d={`M-4 0 H${length}`} stroke="#7A4C2E" strokeWidth="4" />
    </Place>
  );
}

/** One bulb on a string of lights, hanging from `x`, `y`. */
export function LightBulb({ fill, ...place }: PlaceProps & { fill: string }) {
  return (
    <Place {...place}>
      <path d="M-4 -1 H4 V7 H-4 Z" fill="#4E8F62" strokeWidth="1.8" />
      <path d="M0 28 C-10 19 -8 7 0 6 C8 7 10 19 0 28 Z" fill={fill} strokeWidth="2" />
      <path d="M-3 12 Q-4 16 -2 19" stroke="#FFFFFF" strokeWidth="1.6" />
    </Place>
  );
}

/** A spiny holly leaf, growing to the right from its stem. */
export function HollyLeaf({ fill, ...place }: PlaceProps & { fill: string }) {
  return (
    <Place {...place}>
      <path d="M0 0 Q3 -8 8 -13 Q14 -9 20 -16 Q26 -10 34 -15 Q38 -7 52 0 Q38 7 34 15 Q26 10 20 16 Q14 9 8 13 Q3 8 0 0 Z" fill={fill} />
      <path d="M5 0 H40" strokeWidth="1.5" />
    </Place>
  );
}

/** A crescent moon: a disc of radius `r` with a second disc, `cut`, taken out of it. */
export function Crescent({ x, y, r, cut }: { x: number; y: number; r: number; cut: { x: number; y: number; r: number } }) {
  // Where the two circles cross.
  const [dx, dy] = [cut.x - x, cut.y - y];
  const apart = Math.hypot(dx, dy);
  const along = (r * r - cut.r * cut.r + apart * apart) / (2 * apart);
  const across = Math.sqrt(r * r - along * along);
  const cross = (side: number) =>
    `${x + (along * dx - side * across * dy) / apart} ${y + (along * dy + side * across * dx) / apart}`;
  return (
    <path
      fill="#F6CB5E"
      d={`M${cross(1)} A${r} ${r} 0 1 1 ${cross(-1)} A${cut.r} ${cut.r} 0 ${along < apart ? 1 : 0} 0 ${cross(1)} Z`}
    />
  );
}
