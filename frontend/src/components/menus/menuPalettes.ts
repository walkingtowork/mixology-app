import type { DecorationKey, Menu } from '../../types/cocktails';

/*
 * A menu's colours follow its art: the top corner's decoration picks them, or the bottom one's
 * when the top is empty. These are a menu's own colours, not the app theme's, so they live
 * here as data; components read them as --menu-* (paletteStyle).
 *
 * New art needs a line in PALETTE_FOR, and a new palette if none of these suits it.
 */

export interface MenuPalette {
  bg: string;
  text: string;
  /** Secondary text, at least 4.5:1 on bg. */
  muted: string;
  /** The lip under a card. */
  lip: string;
}

const PALETTES = {
  plain: { bg: '#FFFDF7', text: '#4A3A2A', muted: '#7A6650', lip: '#E9DFC7' },
  blossom: { bg: '#FADDE4', text: '#4F2F38', muted: '#7D5460', lip: '#EFC3CE' },
  autumn: { bg: '#F9D9B0', text: '#4C2F1A', muted: '#74512F', lip: '#E9BC86' },
  night: { bg: '#2B2340', text: '#F8F0E0', muted: '#C9BEDD', lip: '#1D172D' },
  dusk: { bg: '#DDD1EE', text: '#352A4A', muted: '#5F527A', lip: '#BFAFD8' },
} satisfies Record<string, MenuPalette>;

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

export function menuPalette(menu: Pick<Menu, 'top_decoration' | 'bottom_decoration'>): MenuPalette {
  const key = menu.top_decoration !== 'none' ? menu.top_decoration : menu.bottom_decoration;
  // A key dropped from the registry can still sit in the database: draw that menu plain.
  return PALETTES[PALETTE_FOR[key] ?? 'plain'];
}

/** The palette as custom properties, for a `style` attribute. */
export function paletteStyle(menu: Pick<Menu, 'top_decoration' | 'bottom_decoration'>): React.CSSProperties {
  const { bg, text, muted, lip } = menuPalette(menu);
  return { '--menu-bg': bg, '--menu-text': text, '--menu-muted': muted, '--menu-lip': lip } as React.CSSProperties;
}
