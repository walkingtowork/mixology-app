import type { ReactNode } from 'react';
import { DECORATIONS } from './decorationRegistry';
import { paletteStyle, type Corners } from './menuPalettes';
import './MenuCover.css';

/** A small picture of a menu: its colours, with its art in the corners it was chosen for. */
export default function MenuCover({ menu, className = '', size = 120, children }: {
  menu: Corners;
  className?: string;
  /** How wide the top art is drawn; the bottom art is a little smaller. */
  size?: number;
  children?: ReactNode;
}) {
  const Top = DECORATIONS[menu.top_decoration]?.Art;
  const Bottom = DECORATIONS[menu.bottom_decoration]?.Art;
  return (
    <div className={`menu-cover ${className}`} style={paletteStyle(menu)}>
      {Top && <span className="menu-cover-art menu-cover-art--top" aria-hidden="true"><Top size={size} /></span>}
      {Bottom && <span className="menu-cover-art menu-cover-art--bottom" aria-hidden="true"><Bottom size={size * 0.7} /></span>}
      {children}
    </div>
  );
}
