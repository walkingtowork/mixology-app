import type { ComponentType } from 'react';
import type { DecorationKey } from '../../types/cocktails';
import {
  AcornArt, BatsArt, BlackCatArt, ChampagneArt, CitrusArt, CobwebArt, DiscoBallArt, GhostArt, HibiscusArt,
  LemonBranchArt, MapleArt, PineappleArt, PineLightsArt, PumpkinArt, SnowmanArt, TacoArt, UmeArt,
} from './MenuDecorations';

export type ArtProps = { size?: number };

type DecorationEntry = {
  label: string;
  /** null means "draw nothing" — used by `none`. */
  Art: ComponentType<ArtProps> | null;
  /** Which slot the artwork was composed for. Advisory only; either slot is allowed. */
  composedFor?: 'top' | 'bottom';
};

/**
 * Every selectable decoration. Keys must stay in sync with DECORATION_CHOICES in
 * backend/cocktails/models.py — a menu row can hold any key this map once had.
 */
export const DECORATIONS: Record<DecorationKey, DecorationEntry> = {
  none: { label: 'None', Art: null },
  ume: { label: 'Ume Blossom Branch', Art: UmeArt, composedFor: 'top' },
  taco: { label: 'Taco', Art: TacoArt, composedFor: 'bottom' },
  hibiscus: { label: 'Hibiscus & Palm', Art: HibiscusArt, composedFor: 'top' },
  pineapple: { label: 'Pineapple', Art: PineappleArt, composedFor: 'bottom' },
  lemon_branch: { label: 'Lemon Branch', Art: LemonBranchArt, composedFor: 'top' },
  citrus: { label: 'Citrus Slices', Art: CitrusArt, composedFor: 'bottom' },
  disco_ball: { label: 'Disco Ball', Art: DiscoBallArt, composedFor: 'top' },
  champagne: { label: 'Bubbly', Art: ChampagneArt, composedFor: 'bottom' },
  maple: { label: 'Maple Branch', Art: MapleArt, composedFor: 'top' },
  pumpkin: { label: 'Pumpkins', Art: PumpkinArt, composedFor: 'bottom' },
  acorn: { label: 'Acorns & Oak', Art: AcornArt, composedFor: 'bottom' },
  pine_lights: { label: 'Pine & Lights', Art: PineLightsArt, composedFor: 'top' },
  snowman: { label: 'Snowman', Art: SnowmanArt, composedFor: 'bottom' },
  ghost: { label: 'Little Ghost', Art: GhostArt, composedFor: 'top' },
  black_cat: { label: 'Black Cat & Moon', Art: BlackCatArt, composedFor: 'top' },
  cobweb: { label: 'Cobweb & Spider', Art: CobwebArt, composedFor: 'top' },
  bats: { label: 'Bats & Moon', Art: BatsArt, composedFor: 'top' },
  // Not drawn yet: it stays in DECORATION_CHOICES so the key is reserved, and
  // `selectableDecorations()` keeps it out of the picker until it has artwork.
  wheat: { label: 'Wheat & Dried Grass', Art: null, composedFor: 'bottom' },
};

/**
 * Keys a picker should offer: 'none' plus every decoration that actually has
 * artwork. Registered-but-undrawn entries are hidden rather than shown as blanks.
 */
export function selectableDecorations(): DecorationKey[] {
  return (Object.keys(DECORATIONS) as DecorationKey[])
    .filter(key => key === 'none' || DECORATIONS[key].Art !== null);
}
