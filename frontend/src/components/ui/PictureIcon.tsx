import type { CSSProperties, ReactNode } from 'react';
import { GLASSES, type CartType, type DrinkColor, type GarnishType, type GlassType, type PictureType } from '../../types/cocktails';
import { drinkVar } from '../../utils/drinkColors';
import GlassIcon from './GlassIcon';

/*
 * The bar carts and the shaker: the logo (layout/BrandMark) and account pictures. On a 48×48 grid,
 * in the glasses' style: an ink outline and flat fills. The tab icon is a simpler drawing of its
 * own (public/favicon.svg), as these blur at 16px. The options not in use are in design/logo.
 */

const INK = 'var(--glass-ink)';

/** An outline stroke with nothing inside. */
const Line = ({ d, w = 2.4, color = INK }: { d: string; w?: number; color?: string }) =>
  <path d={d} fill="none" stroke={color} strokeWidth={w} />;

/** A brass tube: a brass line on a wider ink one. */
const Tube = ({ d }: { d: string }) => <><Line d={d} w={5.6} /><Line d={d} color="var(--cart-brass)" /></>;

const Shape = ({ d, fill, w = 2.2 }: { d: string; fill: string; w?: number }) =>
  <path d={d} fill={fill} stroke={INK} strokeWidth={w} />;

const Ball = ({ x, y, r, fill, w = 1.9 }: { x: number; y: number; r: number; fill: string; w?: number }) =>
  <circle cx={x} cy={y} r={r} fill={fill} stroke={INK} strokeWidth={w} />;

const Shelf = ({ y, fill, x = 6.5, height = 4.6 }: { y: number; fill: string; x?: number; height?: number }) =>
  <rect x={x} y={y} width="36" height={height} rx="2.2" fill={fill} stroke={INK} strokeWidth="2.2" />;

const Wheel = ({ x, y, r }: { x: number; y: number; r: number }) =>
  <><Ball x={x} y={y} r={r} fill="var(--cart-cream)" w={2.4} /><circle cx={x} cy={y} r="1.3" fill={INK} /></>;

/** A bottle standing at `x`, `y`, its body `h` tall under a neck of 6. */
function Bottle({ x, y, h, w = 8.4, fill = 'var(--cart-bottle)' }: { x: number; y: number; h: number; w?: number; fill?: string }) {
  const [left, right] = [x + w * 0.29, x + w * 0.71];   // the neck
  return (
    <Shape
      fill={fill}
      d={`M${left} ${y - h - 6} H${right} V${y - h + 1} Q${x + w} ${y - h + 3} ${x + w} ${y - h + 6.5} V${y} H${x} V${y - h + 6.5} Q${x} ${y - h + 3} ${left} ${y - h + 1} Z`}
    />
  );
}

/** A coupe standing at `x` (its middle), `y`. */
const Coupe = ({ x, y, h, r }: { x: number; y: number; h: number; r: number }) => (
  <>
    <Line d={`M${x} ${y - h + 6.5} V${y - 0.6} M${x - 3.2} ${y - 0.6} H${x + 3.2}`} w={2.2} />
    <Shape
      fill="var(--cart-drink)"
      d={`M${x - r} ${y - h} H${x + r} Q${x + r - 0.6} ${y - h + 6.8} ${x} ${y - h + 6.8} Q${x - r + 0.6} ${y - h + 6.8} ${x - r} ${y - h} Z`}
    />
  </>
);

const HOOP = 'M24 4 A17.5 17.5 0 1 1 23.99 4 Z';

const DRAWINGS: Record<CartType, ReactNode> = {
  cart_trolley: (
    <>
      <Tube d="M3.5 12.5 H7 Q10 12.5 10 15.5 V38" />
      <Tube d="M39 27 V36" />
      <Bottle x={14} y={22} h={13} />
      <Coupe x={31.5} y={22} h={11} r={6} />
      <Ball x={19} y={30.6} r={2.9} fill="var(--cart-lemon)" />
      <Ball x={25.6} y={30.6} r={2.9} fill="var(--cart-lime)" />
      <Shelf y={21.5} fill="var(--cart-paint)" />
      <Shelf y={33.4} fill="var(--cart-paint)" />
      <Wheel x={13.5} y={42.4} r={3.9} />
      <Wheel x={35.5} y={42.4} r={3.9} />
    </>
  ),
  cart_round: (
    <>
      <Line d="M14 35 L12 41 M34 35 L36 41" w={2.6} />
      <Line d={HOOP} w={6} />
      <Line d={HOOP} w={2.8} color="var(--cart-brass)" />
      <Bottle x={14.6} y={23.5} h={8.6} w={7.8} />
      <Coupe x={30} y={23.5} h={10} r={5.4} />
      <Ball x={20.5} y={29.8} r={2.7} fill="var(--cart-lemon)" />
      <Ball x={27} y={29.8} r={2.7} fill="var(--cart-drink)" />
      <Shelf x={6} y={22.6} height={4} fill="var(--cart-brass)" />
      <Wheel x={12} y={43} r={3.4} />
      <Wheel x={36} y={43} r={3.4} />
    </>
  ),
  cart_push: (
    <>
      <Line d="M32.5 31 V44 M30 44.4 H35" w={2.8} />
      <Bottle x={8.5} y={20.4} h={11.5} />
      <Bottle x={18.8} y={20.4} h={8.5} w={7.4} fill="var(--cart-bottle-amber)" />
      <Coupe x={32} y={20.4} h={10} r={4.8} />
      <Tube d="M34 26 H38.5 L44.5 15.5" />
      <Shape d="M4 20 H37 L35.4 31 Q35.2 32.6 33.4 32.6 H7.6 Q5.8 32.6 5.6 31 Z" fill="var(--cart-paint-blue)" />
      <Line d="M5.6 24.6 H35.8" w={1.6} color="var(--cart-cream)" />
      <Ball x={18} y={35.6} r={9} fill="var(--cart-cream)" w={2.8} />
      <Line d="M18 27.5 V43.7 M9.9 35.6 H26.1 M12.3 29.9 L23.7 41.3 M23.7 29.9 L12.3 41.3" w={1.5} />
      <Ball x={18} y={35.6} r={2.5} fill="var(--cart-brass)" w={1.8} />
    </>
  ),
  shaker: (
    <>
      <g transform="rotate(14 24 24)">
        <Shape d="M19 3.5 H29 V9 H19 Z" fill="var(--cart-silver)" />
        <Shape d="M14 19 Q14 9 24 9 Q34 9 34 19 Z" fill="var(--cart-silver)" />
        <Shape d="M13 19 H35 L32 43 Q31.8 45 30 45 H18 Q16.2 45 16 43 Z" fill="var(--cart-silver)" />
        <Line d="M18 24 L19.2 34" w={1.8} color="var(--cart-cream)" />
      </g>
      <Line d="M4.5 17 L8 19 M4 26 H8 M40 30 H44 M41 37 L44 39" w={2.2} />
    </>
  ),
};

const isGlass = (picture: PictureType): picture is GlassType => GLASSES.some(g => g.value === picture);

/** An account picture: a glass, a bar cart or the shaker. Decorative, so name it beside it. */
export default function PictureIcon({ picture, size, color, garnish }: {
  picture: PictureType;
  size: number;
  /** Colours the drink, a cart's paint or the shaker's metal. */
  color?: DrinkColor | '';
  /** On a glass: as GlassIcon's. */
  garnish?: GarnishType;
}) {
  const tint = drinkVar(color);
  if (isGlass(picture)) return <GlassIcon glass={picture} size={size} tooltip={false} liquid={tint} garnish={garnish} />;
  const paint = tint
    ? { '--cart-paint': tint, '--cart-paint-blue': tint, '--cart-silver': tint } as CSSProperties
    : undefined;
  return (
    <svg style={paint} width={size} height={size} viewBox="0 0 48 48" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {DRAWINGS[picture]}
    </svg>
  );
}
