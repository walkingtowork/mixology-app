/**
 * The art in a menu's corners, in the glasses' ink-and-flat-colour style.
 *
 * Each `*Art` is a drawing with no position of its own: `DecorationSlot` puts it in a corner, and
 * pickers draw it small. It is *composed* for one corner, though: art for the top comes in from the
 * left and top edges, art for the bottom sits on the bottom right. Never flip one to suit the other;
 * mirroring was tried and reverted (7c62399). The pieces are in decorationShapes.tsx.
 */

import { useId } from 'react';
import {
  Acorn, Branch, CitrusSlice, Crescent, Drawing, Flower, Frond, HollyLeaf, Leaf, Lemon, LightBulb,
  MapleLeaf, PineBranch, Place, Pumpkin, Sparkle, type PlaceProps,
} from './decorationShapes';

type ArtProps = { size?: number };

/* ---------- Everyday ---------- */

export function UmeArt({ size = 220 }: ArtProps) {
  const [deep, pale] = ['#F48FB1', '#FFC2D4'];
  return (
    <Drawing size={size}>
      <Branch d="M-8 24 C40 22 76 48 112 40 S160 14 178 18" width={7} />
      <Branch d="M40 27 C46 62 30 92 50 136" width={5} />
      <Branch d="M94 44 C104 62 104 76 122 90" width={4} />
      <Flower x={48} y={40} r={27} angle={8} fill={deep} />
      <Flower x={98} y={40} r={22} angle={30} fill={pale} />
      <Flower x={36} y={98} r={22} angle={-18} fill={pale} />
      <Flower x={124} y={92} r={16} angle={10} fill={deep} />
      <Flower x={152} y={20} r={15} fill={deep} />
      <circle cx="180" cy="18" r="6" fill="#E5698F" />
      <circle cx="52" cy="138" r="7" fill="#E5698F" />
    </Drawing>
  );
}

export function TacoArt({ size = 220 }: ArtProps) {
  const lime = '#8CBF4B';
  return (
    <Drawing size={size}>
      <Place x={122} y={146} angle={-12} scale={1.12}>
        <path d="M-66 26 Q-72 4 -54 -2 Q-54 -22 -34 -20 Q-24 -40 -4 -32 Q12 -46 28 -30 Q48 -34 52 -14 Q70 -8 66 26 Z" fill="#8CC759" />
        <circle cx="-30" cy="-8" r="10" fill="#E9573F" />
        <circle cx="8" cy="-19" r="10" fill="#E9573F" />
        <circle cx="40" cy="-6" r="10" fill="#E9573F" />
        <path d="M-16 -10 L-8 -24 L2 -8 Z M22 -12 L32 -26 L36 -8 Z" fill="#FFD75E" />
        <path d="M-70 40 C-70 -26 70 -26 70 40 Q70 48 60 48 H-60 Q-70 48 -70 40 Z" fill="#F5B54A" />
        <path d="M-36 24 h.1 M-8 8 h.1 M20 26 h.1 M44 16 h.1 M-18 36 h.1" stroke="#C97F22" strokeWidth="5" />
        <path d="M-24 25 Q-17 17 -10 25 M10 25 Q17 17 24 25 M-6 30 Q0 37 6 30" />
        <path d="M-33 33 h6 M27 33 h6" stroke="#F48FB1" strokeWidth="7" />
      </Place>
      {/* The skin faces out, the cut side the taco. */}
      <Place x={60} y={92} angle={135}>
        <path d="M-26 0 A26 26 0 0 0 26 0 Z" fill="#6DB35A" />
        <path d="M-20 0 A20 20 0 0 0 20 0 Z" fill="#DDF0A8" stroke="none" />
        <path d="M0 0 V19 M0 0 L-14 13 M0 0 L14 13" stroke={lime} strokeWidth="2" />
        <path d="M-26 0 H26" />
      </Place>
    </Drawing>
  );
}

/* ---------- Summer and parties ---------- */

const [CORAL, MANGO, ROSE] = ['#FF6F61', '#FFC145', '#FF9EB5'];

export function HibiscusArt({ size = 220 }: ArtProps) {
  return (
    <Drawing size={size}>
      <Frond x={-12} y={62} angle={-18} length={150} fill="#3FA56B" />
      <Frond x={-12} y={20} angle={28} length={170} fill="#2E8A5A" />
      <Frond x={20} y={-14} angle={74} length={150} fill="#57B878" />
      <Flower hibiscus x={44} y={46} r={40} angle={-14} fill={CORAL} />
      <Flower hibiscus x={104} y={34} r={25} angle={20} fill={MANGO} heart="#FFF1B8" />
      <Flower hibiscus x={38} y={112} r={22} angle={30} fill={ROSE} />
    </Drawing>
  );
}

const CROWN = [-34, -18, 0, 18, 34];

export function PineappleArt({ size = 220 }: ArtProps) {
  const id = useId();
  return (
    <Drawing size={size}>
      {/* Behind the pineapple, crossing its middle. */}
      <Frond x={224} y={206} angle={-164} length={176} fill="#2E8A5A" />
      <Place x={136} y={152} angle={8}>
        {CROWN.map((turn, i) => (
          <path
            key={turn} transform={`translate(0 -44) rotate(${turn})`} fill={i % 2 ? '#57B878' : '#3FA56B'}
            d="M-9 4 Q-10 -26 0 -46 Q10 -26 9 4 Z"
          />
        ))}
        <clipPath id={id}><ellipse cy="8" rx="40" ry="54" /></clipPath>
        <ellipse cy="8" rx="40" ry="54" fill="#F8C33C" stroke="none" />
        <path
          clipPath={`url(#${id})`} stroke="#B97A1E" strokeWidth="2"
          d="M-60 -8 L20 72 M-50 -28 L40 62 M-34 -42 L50 42 M-14 -52 L60 22 M10 -58 L60 -8 M60 -8 L-20 72 M50 -28 L-40 62 M34 -42 L-50 42 M14 -52 L-60 22 M-10 -58 L-60 -8"
        />
        <ellipse cy="8" rx="40" ry="54" />
      </Place>
      <Flower hibiscus x={196} y={182} r={30} angle={14} fill={CORAL} />
      <Flower hibiscus x={76} y={196} r={22} angle={-20} fill={ROSE} />
    </Drawing>
  );
}

const [LEAF, LEAF_DARK] = ['#6DB35A', '#4E9A4C'];

export function LemonBranchArt({ size = 220 }: ArtProps) {
  return (
    <Drawing size={size}>
      <Branch d="M-8 34 C40 28 76 44 112 26 M44 32 C52 66 40 92 62 128" width={5} color="#8A5A34" />
      <Leaf x={70} y={34} angle={-48} scale={1.1} fill={LEAF} />
      <Leaf x={108} y={27} angle={-14} scale={1.15} fill={LEAF_DARK} />
      <Leaf x={52} y={72} angle={18} fill={LEAF} />
      <Leaf x={20} y={32} angle={-60} fill={LEAF_DARK} />
      <Leaf x={48} y={94} angle={150} scale={0.95} fill={LEAF_DARK} />
      <Lemon x={100} y={66} angle={64} scale={0.95} />
      <Lemon x={24} y={76} angle={82} scale={1.05} />
      <Lemon x={72} y={150} angle={78} scale={0.9} />
      <Flower x={56} y={34} r={17} angle={10} fill="#FFFDF5" heart={MANGO} />
      <Flower x={132} y={18} r={12} angle={40} fill="#FFFDF5" heart={MANGO} />
    </Drawing>
  );
}

export function CitrusArt({ size = 220 }: ArtProps) {
  return (
    <Drawing size={size}>
      <Lemon x={74} y={186} angle={-16} scale={0.95} />
      <CitrusSlice x={156} y={150} r={50} rind="#F28B30" flesh="#FBA94C" />
      <CitrusSlice x={98} y={140} r={32} rind="#8CBF4B" flesh="#C4E27F" />
      <CitrusSlice x={196} y={208} r={34} rind="#E9573F" flesh="#F98B74" />
      <Leaf x={118} y={108} angle={-120} scale={0.9} fill={LEAF_DARK} />
      <Leaf x={128} y={206} angle={8} fill={LEAF} />
    </Drawing>
  );
}

const BALL = { x: 62, y: 80, r: 54 };
const FACETS = ['#FF9ACB', '#FFFFFF', '#9CC9FF', '#C9B2FF', '#FFE07A', '#C9D3F5'];
/** The mirror tiles: 8 rows of 8, narrower toward the edges as if wrapped round the ball. */
const TILES = Array.from({ length: 64 }, (_, i) => {
  const [row, col] = [Math.floor(i / 8), i % 8];
  const edge = (n: number) => BALL.r * (1 - Math.cos((Math.PI * n) / 8));
  const [top, bottom] = [edge(row), edge(row + 1)];
  const half = Math.sqrt(BALL.r ** 2 - ((top + bottom) / 2 - BALL.r) ** 2) + 4;
  const across = (n: number) => BALL.x - half * Math.cos((Math.PI * n) / 8);
  return {
    x: across(col), y: BALL.y - BALL.r + top, width: across(col + 1) - across(col), height: bottom - top,
    fill: FACETS[(row * 5 + col * 3 + ((row * col) % 4)) % FACETS.length],
  };
});

export function DiscoBallArt({ size = 220 }: ArtProps) {
  // Its own id each time: a picker shows several of the same drawing on one page.
  const id = useId();
  return (
    <Drawing size={size}>
      <path d="M62 -6 V26" strokeWidth="3" />
      <clipPath id={id}><circle cx={BALL.x} cy={BALL.y} r={BALL.r} /></clipPath>
      <g clipPath={`url(#${id})`} strokeWidth="1.5">
        {TILES.map(tile => <rect key={`${tile.x} ${tile.y}`} {...tile} />)}
      </g>
      <circle cx={BALL.x} cy={BALL.y} r={BALL.r} strokeWidth="3" />
      <path d="M54 20 H70 V28 H54 Z" fill="#FFD75E" />
      <Sparkle x={98} y={42} r={24} fill="#FFFFFF" />
      <Sparkle x={136} y={96} r={13} fill="#FFE07A" />
      <Sparkle x={28} y={152} r={16} fill="#FF9ACB" />
      <Sparkle x={142} y={24} r={10} fill="#9CC9FF" />
      <Sparkle x={96} y={156} r={9} fill="#FFFFFF" />
    </Drawing>
  );
}

/** x, y, turn, colour */
const CONFETTI: [number, number, number, string][] = [
  [118, 34, 20, '#FF9ACB'], [132, 14, 60, '#9CC9FF'], [84, 70, 10, '#FFE07A'], [56, 48, 45, '#FF9ACB'],
  [76, 14, 70, '#C9B2FF'], [48, 122, 30, '#9CC9FF'], [196, 64, 50, '#FFE07A'], [202, 102, 15, '#FF9ACB'],
  [72, 150, 80, '#FFE07A'], [44, 186, 20, '#FF9ACB'],
];

export function ChampagneArt({ size = 220 }: ArtProps) {
  return (
    <Drawing size={size}>
      <Place x={146} y={142} angle={-24}>
        <path d="M-11 -74 H11 V-34 C11 -20 28 -16 28 6 V82 H-28 V6 C-28 -16 -11 -20 -11 -34 Z" fill="#3F8F68" />
        <path d="M-12 -74 H12 V-36 Q0 -28 -12 -36 Z" fill="#FFD75E" />
        <path d="M-28 20 H28 V58 H-28 Z" fill="#FFF6DC" />
        <Sparkle x={0} y={39} r={13} fill="#E85C9B" />
        <path d="M-19 8 V14 M-19 64 V74" stroke="#9AD6B4" strokeWidth="4" />
      </Place>
      <Place x={98} y={42} angle={-38}><path d="M-9 -8 Q0 -22 9 -8 L6 10 H-6 Z" fill="#E0B07A" /></Place>
      <Sparkle x={150} y={36} r={16} fill="#FFFFFF" />
      <Sparkle x={62} y={84} r={12} fill="#FFE07A" />
      {CONFETTI.map(([x, y, turn, fill]) => (
        <Place key={`${x} ${y}`} x={x} y={y} angle={turn}>
          <rect x="-6" y="-3.5" width="12" height="7" rx="2" fill={fill} strokeWidth="1.6" />
        </Place>
      ))}
    </Drawing>
  );
}

/* ---------- Autumn ---------- */

const [RUST, GOLD, BRICK] = ['#E0542B', '#F6A52E', '#C23B22'];

export function MapleArt({ size = 220 }: ArtProps) {
  // Every leaf's stem starts on a branch.
  return (
    <Drawing size={size}>
      <MapleLeaf x={10} y={24} angle={194} scale={17} fill={GOLD} />
      <MapleLeaf x={112} y={36} angle={176} scale={23} fill={GOLD} />
      <MapleLeaf x={150} y={21} angle={158} scale={18} fill={RUST} />
      <MapleLeaf x={39} y={66} angle={236} scale={17} fill={BRICK} />
      <MapleLeaf x={40} y={100} angle={98} scale={20} fill={BRICK} />
      <Branch d="M-8 22 C40 24 80 46 118 34 S164 12 180 14" width={7} />
      <Branch d="M38 26 C44 62 30 94 46 132" width={5} />
      <MapleLeaf x={66} y={35} angle={172} scale={22} fill={RUST} />
      <MapleLeaf x={124} y={32} angle={24} scale={14} fill={BRICK} />
      <MapleLeaf x={180} y={14} angle={104} scale={15} fill={GOLD} />
      <MapleLeaf x={46} y={130} angle={170} scale={23} fill={GOLD} />
    </Drawing>
  );
}

export function PumpkinArt({ size = 220 }: ArtProps) {
  return (
    <Drawing size={size}>
      <Pumpkin x={128} y={152} scale={1.2} />
      <Pumpkin x={188} y={184} scale={0.75} />
      <Pumpkin x={76} y={196} scale={0.55} />
      <Branch d="M104 104 C88 92 96 74 108 82 S104 100 96 92" width={2.5} color="#6E8F3E" />
    </Drawing>
  );
}

export function AcornArt({ size = 220 }: ArtProps) {
  return (
    <Drawing size={size}>
      <MapleLeaf x={96} y={196} angle={-80} scale={28} fill={GOLD} />
      <MapleLeaf x={182} y={128} angle={24} scale={20} fill={BRICK} />
      <Acorn x={150} y={150} angle={14} scale={1.25} />
      <Acorn x={92} y={166} angle={-24} scale={0.95} />
      <Acorn x={190} y={188} angle={30} scale={0.8} />
    </Drawing>
  );
}

/* ---------- Winter ---------- */

const BERRY = '#D8402F';

export function PineLightsArt({ size = 220 }: ArtProps) {
  return (
    <Drawing size={size}>
      <PineBranch x={-10} y={24} angle={20} length={140} />
      <PineBranch x={8} y={-10} angle={62} length={150} />
      <PineBranch x={-12} y={8} angle={-4} length={110} />
      <path d="M-6 60 Q40 92 78 66 T168 28" />
      <LightBulb x={18} y={73} angle={10} fill="#F6C544" />
      <LightBulb x={52} y={77} fill="#E4573D" />
      <LightBulb x={88} y={60} angle={-14} fill="#6CB8D6" />
      <LightBulb x={124} y={46} angle={-6} fill="#F6C544" />
      <LightBulb x={158} y={33} angle={-12} fill="#E4573D" />
      <circle cx="48" cy="28" r="17" fill={BERRY} />
      <path d="M43 6 H53 V13 H43 Z" fill="#F6C544" strokeWidth="1.8" />
      <path d="M39 24 Q42 17 48 16" stroke="#FFB6A6" strokeWidth="3" />
    </Drawing>
  );
}

export function SnowmanArt({ size = 220 }: ArtProps) {
  return (
    <Drawing size={size}>
      <path d="M6 232 Q50 186 122 200 T232 184 V232 Z" fill="#F4F8F6" />
      <circle cx="140" cy="164" r="42" fill="#FFFFFF" />
      <circle cx="140" cy="100" r="30" fill="#FFFFFF" />
      <Branch d="M178 146 L206 122 M202 126 L212 128 M203 124 L202 112 M102 150 L76 136" width={3} color="#8A5A34" />
      <path d="M154 134 L166 170 L152 174 L145 138 Z" fill={BERRY} />
      <path d="M112 122 Q140 138 168 122 L169 134 Q140 150 111 134 Z" fill={BERRY} />
      <path d="M121 76 L118 40 H160 L159 76 Q140 71 121 76 Z" fill="#4A4066" />
      <path d="M120 62 H159.5 V73 Q140 68 121 73 Z" fill="#F6C544" strokeWidth="1.8" />
      <path d="M112 78 Q140 70 168 78 L166 85 Q140 78 114 85 Z" fill="#4A4066" />
      <path d="M130 97 h.1 M151 97 h.1 M140 160 h.1 M140 178 h.1" strokeWidth="6.5" />
      <path d="M140 102 L166 107 L140 111 Z" fill="#F28B30" />
      {/* Holly, in the snow at its feet */}
      <HollyLeaf x={62} y={194} angle={-152} scale={1.05} fill="#3F9A5E" />
      <HollyLeaf x={64} y={190} angle={-88} scale={1.05} fill="#57B878" />
      <HollyLeaf x={68} y={194} angle={-26} scale={0.95} fill="#3F9A5E" />
      <circle cx="56" cy="190" r="8.5" fill={BERRY} />
      <circle cx="72" cy="188" r="8.5" fill={BERRY} />
      <circle cx="65" cy="202" r="8.5" fill={BERRY} />
      <path d="M53 187 h.1 M69 185 h.1 M62 199 h.1" stroke="#FFB6A6" strokeWidth="4" />
    </Drawing>
  );
}

/* ---------- Halloween ---------- */

const [PLUM, STAR, LAVENDER] = ['#6A5590', '#F6CB5E', '#B9ABD6'];

function Ghost(place: PlaceProps) {
  return (
    <Place {...place}>
      <ellipse cx="-47" cy="8" rx="11" ry="6.5" transform="rotate(-35 -47 8)" fill="#FFFFFF" />
      <ellipse cx="47" cy="6" rx="11" ry="6.5" transform="rotate(30 47 6)" fill="#FFFFFF" />
      <path
        fill="#FFFFFF"
        d="M-45 50 L-45 -15 A45 45 0 0 1 45 -15 L45 50 Q37.5 38 30 50 Q22.5 62 15 50 Q7.5 38 0 50 Q-7.5 62 -15 50 Q-22.5 38 -30 50 Q-37.5 62 -45 50 Z"
      />
      <path d="M32 -16 Q36 8 32 32" stroke="#DCD3EE" strokeWidth="8" />
      <g stroke="none">
        <ellipse cx="-15" cy="-14" rx="5.5" ry="7.5" fill="var(--glass-ink)" />
        <ellipse cx="15" cy="-14" rx="5.5" ry="7.5" fill="var(--glass-ink)" />
        <circle cx="-13.2" cy="-16.5" r="1.9" fill="#FFFFFF" />
        <circle cx="16.8" cy="-16.5" r="1.9" fill="#FFFFFF" />
        <ellipse cx="-26" cy="1" rx="7" ry="4" fill="#F9A8D4" />
        <ellipse cx="26" cy="1" rx="7" ry="4" fill="#F9A8D4" />
        <ellipse cy="3" rx="4" ry="5" fill="var(--glass-ink)" />
      </g>
    </Place>
  );
}

export function GhostArt({ size = 220 }: ArtProps) {
  return (
    <Drawing size={size}>
      <Ghost x={76} y={80} angle={-9} />
      <Ghost x={164} y={44} scale={0.4} angle={12} />
      <text
        x="134" y="124" transform="rotate(-8 134 124)" fill={LAVENDER} stroke="none"
        fontFamily="var(--font-display)" fontWeight="600" fontSize="22"
      >
        boo!
      </text>
      <Sparkle x={30} y={166} r={9} fill={STAR} />
      <Sparkle x={176} y={90} r={7} fill={LAVENDER} />
      <Sparkle x={128} y={18} r={6} fill={STAR} />
    </Drawing>
  );
}

export function BlackCatArt({ size = 220 }: ArtProps) {
  const [coat, eye] = ['#4A4066', '#E4F07A'];
  const tail = 'M-20 -6 C-42 0 -46 24 -34 39 C-28 46 -18 44 -20 36';
  return (
    <Drawing size={size}>
      <Crescent x={80} y={84} r={68} cut={{ x: 110, y: 64, r: 58 }} />
      {/* Sitting in the hollow of the moon, its tail over the edge */}
      <Place x={106} y={131} scale={1.08}>
        <path d={tail} strokeWidth="11" />
        <path d={tail} stroke={coat} strokeWidth="6.5" />
        <path d="M-25 -4 C-28 -18 -12 -28 -5 -52 H17 C22 -32 23 -12 19 -3 Q-3 5 -25 -4 Z" fill={coat} />
        <path d="M-7 -60 L-5 -80 L6 -70 H11 L21 -79 L23 -60 A15.5 14.5 0 1 1 -7 -60 Z" fill={coat} />
        <ellipse cx="2" cy="-57" rx="3.4" ry="4.4" fill={eye} strokeWidth="1.4" />
        <ellipse cx="14" cy="-57" rx="3.4" ry="4.4" fill={eye} strokeWidth="1.4" />
        <path d="M2 -59 V-55 M14 -59 V-55" strokeWidth="1.8" />
        <path d="M6.5 -50 H9.5 L8 -48.5 Z" fill="#F48FB1" strokeWidth="1" />
      </Place>
      <Sparkle x={166} y={36} r={11} fill="#FFFFFF" />
      <Sparkle x={176} y={98} r={7} fill={STAR} />
      <Sparkle x={26} y={178} r={8} fill="#FFFFFF" />
    </Drawing>
  );
}

/** Spokes fan out from the corner (0,0); rings sag back toward it between spokes. */
const WEB_SPOKES = [6, 22, 38, 54, 70, 86].map(a => a * Math.PI / 180);
const WEB_RINGS = [38, 74, 112, 150];
const webPoint = (r: number, a: number) => `${(r * Math.cos(a)).toFixed(1)} ${(r * Math.sin(a)).toFixed(1)}`;
const WEB = [
  ...WEB_SPOKES.map(a => `M0 0 L${webPoint(166, a)}`),
  ...WEB_RINGS.flatMap(r => WEB_SPOKES.map((a, i) => i === 0
    ? `M${webPoint(r, a)}`
    : `Q${webPoint(r * 0.86, (a + WEB_SPOKES[i - 1]) / 2)} ${webPoint(r, a)}`)),
].join(' ');
const LEGS = [0, 1, 2, 3].map(k => {
  const [y0, y1, y2] = [-5 + k * 4, -14 + k * 7, -2 + k * 8];
  return `M9 ${y0} Q24 ${y1} 27 ${y2} M-9 ${y0} Q-24 ${y1} -27 ${y2}`;
}).join(' ');

export function CobwebArt({ size = 220 }: ArtProps) {
  return (
    <Drawing size={size}>
      <path d={WEB} strokeWidth="4.4" />
      <path d={WEB} stroke="#FFFFFF" strokeWidth="1.8" />
      {/* A spider on its own thread */}
      <path d="M118 92 V140" strokeWidth="2" />
      <Place x={118} y={154} scale={1.15}>
        <path d={LEGS} strokeWidth="2.8" />
        <circle r="14" fill={PLUM} />
        <g stroke="none">
          <circle cx="-4.8" cy="-2" r="4.4" fill="#FFFFFF" />
          <circle cx="4.8" cy="-2" r="4.4" fill="#FFFFFF" />
          <circle cx="-4.2" cy="-1.4" r="2" fill="var(--glass-ink)" />
          <circle cx="5.4" cy="-1.4" r="2" fill="var(--glass-ink)" />
        </g>
        <path d="M-3.5 6 Q0 9 3.5 6" strokeWidth="1.6" />
      </Place>
    </Drawing>
  );
}

/** A bat with a wingspan of twice its scale, facing out. */
function Bat(place: PlaceProps) {
  return (
    <Place {...place}>
      <path
        fill={PLUM}
        d="M0 -.18 L.09 -.4 L.17 -.18 C.35 -.27 .6 -.5 1 -.32 Q.82 -.12 .84 .1 Q.68 -.04 .56 .14 Q.44 .02 .3 .22 Q.2 .12 .13 .2 L0 .36 L-.13 .2 Q-.2 .12 -.3 .22 Q-.44 .02 -.56 .14 Q-.68 -.04 -.84 .1 Q-.82 -.12 -1 -.32 C-.6 -.5 -.35 -.27 -.17 -.18 L-.09 -.4 Z"
      />
      <path d="M-.065 -.06 h.001 M.065 -.06 h.001" stroke="#FFFFFF" strokeWidth=".085" />
    </Place>
  );
}

export function BatsArt({ size = 220 }: ArtProps) {
  return (
    <Drawing size={size}>
      <Crescent x={58} y={58} r={46} cut={{ x: 80, y: 44, r: 40 }} />
      {/* Flying out of the corner toward the drinks, smaller with distance */}
      <Bat x={112} y={76} scale={42} angle={-10} />
      <Bat x={48} y={136} scale={28} angle={12} />
      <Bat x={156} y={32} scale={22} angle={16} />
      <Bat x={112} y={134} scale={17} angle={-14} />
      <Sparkle x={134} y={14} r={7} fill="#FFFFFF" />
      <Sparkle x={20} y={174} r={8} fill={STAR} />
      <Sparkle x={166} y={98} r={6} fill="#FFFFFF" />
    </Drawing>
  );
}
