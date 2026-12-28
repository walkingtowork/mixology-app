import type { DecorationKey, Menu } from '../../types/cocktails';

/*
 * A menu's colours follow its art: the top corner's decoration picks them, or the bottom one's
 * when the top is empty. These are a menu's own colours, not the app theme's, so they live
 * here as data; components read them as --menu-* (paletteStyle).
 *
 * New art needs a line in PALETTE_FOR, and a new palette if none of these suits it.
 */

export interface MenuPalette {
  /** The page. */
  bg: string;
  text: string;
  /** Secondary text. */
  muted: string;
  /** A drink's card on the page, and the lip under it. */
  card: string;
  lip: string;
  /** Behind a glass, which is drawn in dark ink: always light, even on a dark page. */
  tile: string;
  /** The Order button, its lip and its words. */
  accent: string;
  accentLip: string;
  onAccent: string;
  /** The menu's card on the All menus page, when `bg` would disappear into the app's own. */
  cover?: string;
}

/** Text is at least 4.5:1 wherever it sits (checked in menuPalettes.test.ts). */
export const PALETTES = {
  plain: {
    bg: '#FBF6E9', text: '#4A3A2A', muted: '#7A6650', card: '#FFFDF7', lip: '#E9DFC7', tile: '#DCEFD9',
    accent: '#2F7D4F', accentLip: '#1F5C38', onAccent: '#FFFFFF', cover: '#FFFDF7',
  },
  blossom: {
    bg: '#FADDE4', text: '#4F2F38', muted: '#7D5460', card: '#FFF9F8', lip: '#EFC3CE', tile: '#FCE7D3',
    accent: '#A83E60', accentLip: '#7C2A45', onAccent: '#FFFFFF',
  },
  autumn: {
    bg: '#F9D9B0', text: '#4C2F1A', muted: '#74512F', card: '#FFF9EE', lip: '#E9BC86', tile: '#FBE6C8',
    accent: '#A6471B', accentLip: '#7A3211', onAccent: '#FFFFFF',
  },
  night: {
    bg: '#2B2340', text: '#F8F0E0', muted: '#C9BEDD', card: '#3B3156', lip: '#1D172D', tile: '#E9DDF5',
    accent: '#F2A548', accentLip: '#B8742A', onAccent: '#33230F',
  },
  dusk: {
    bg: '#DDD1EE', text: '#352A4A', muted: '#5F527A', card: '#FCF9FF', lip: '#BFAFD8', tile: '#EEE6F8',
    accent: '#66479A', accentLip: '#483070', onAccent: '#FFFFFF',
  },
} satisfies Record<string, MenuPalette>;

/** Just the part of a menu that says how it looks. */
export type Corners = Pick<Menu, 'top_decoration' | 'bottom_decoration'>;

/** Black art (bats, the cat, the cobweb) needs the lighter dusk: it vanishes on night. */
const PALETTE_FOR: Record<DecorationKey, keyof typeof PALETTES> = {
  none: 'plain',
  ume: 'blossom',
  taco: 'autumn',
  maple: 'autumn',
  pumpkin: 'autumn',
  acorn: 'autumn',
  wheat: 'autumn',
  ghost: 'night',
  black_cat: 'dusk',
  cobweb: 'dusk',
  bats: 'dusk',
};

export function menuPalette(menu: Corners): MenuPalette {
  const key = menu.top_decoration !== 'none' ? menu.top_decoration : menu.bottom_decoration;
  // A key dropped from the registry can still sit in the database: draw that menu plain.
  return PALETTES[PALETTE_FOR[key] ?? 'plain'];
}

/** The palette as custom properties, for a `style` attribute. */
export function paletteStyle(menu: Corners): React.CSSProperties {
  const p = menuPalette(menu);
  return {
    '--menu-bg': p.bg,
    '--menu-text': p.text,
    '--menu-muted': p.muted,
    '--menu-card': p.card,
    '--menu-lip': p.lip,
    '--menu-tile': p.tile,
    '--menu-accent': p.accent,
    '--menu-accent-lip': p.accentLip,
    '--menu-on-accent': p.onAccent,
    '--menu-cover': p.cover ?? p.bg,
  } as React.CSSProperties;
}
