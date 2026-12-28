import type { DecorationKey } from '../../types/cocktails';
import type { Corners } from './menuPalettes';

/*
 * The ready-made looks on a menu's Look tab. A look is a pair of corners; its colours follow
 * from them (menuPalettes.ts). To add one, add an entry here. New art comes first, in
 * decorationRegistry.ts.
 */

export interface Look extends Corners {
  name: string;
}

const look = (name: string, top_decoration: DecorationKey, bottom_decoration: DecorationKey): Look =>
  ({ name, top_decoration, bottom_decoration });

export const LOOK_GROUPS: { name: string; looks: Look[] }[] = [
  { name: 'Everyday', looks: [look('Plain', 'none', 'none'), look('Ume & Taco', 'ume', 'taco')] },
  { name: 'Autumn', looks: [look('Autumn', 'maple', 'pumpkin')] },
  {
    name: 'Halloween',
    looks: [
      look('Little Ghost', 'ghost', 'pumpkin'),
      look('Black Cat', 'black_cat', 'pumpkin'),
      look('Bats & Moon', 'bats', 'pumpkin'),
      look('Cobweb', 'cobweb', 'pumpkin'),
    ],
  },
];

export const sameCorners = (a: Corners, b: Corners) =>
  a.top_decoration === b.top_decoration && a.bottom_decoration === b.bottom_decoration;

/** Whether a menu's corners were mixed by hand: they match none of the looks. */
export const isOwnMix = (menu: Corners) =>
  !LOOK_GROUPS.some(group => group.looks.some(l => sameCorners(l, menu)));
