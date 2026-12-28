import type { ReactNode } from 'react';
import type { Menu } from '../../types/cocktails';
import { DECORATIONS } from './decorationRegistry';
import { paletteStyle } from './menuPalettes';
import './MenuCover.css';

/** A small picture of a menu: its colours, with its art in the corners it was chosen for. */
export default function MenuCover({ menu, className = '', children }: {
  menu: Pick<Menu, 'top_decoration' | 'bottom_decoration'>;
  className?: string;
  children?: ReactNode;
}) {
  const Top = DECORATIONS[menu.top_decoration]?.Art;
  const Bottom = DECORATIONS[menu.bottom_decoration]?.Art;
  return (
    <div className={`menu-cover ${className}`} style={paletteStyle(menu)}>
      {Top && <span className="menu-cover-art menu-cover-art--top" aria-hidden="true"><Top size={120} /></span>}
      {Bottom && <span className="menu-cover-art menu-cover-art--bottom" aria-hidden="true"><Bottom size={84} /></span>}
      {children}
    </div>
  );
}
