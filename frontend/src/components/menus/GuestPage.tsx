import type { ReactNode } from 'react';
import type { Menu, Recipe } from '../../types/cocktails';
import GlassIcon from '../ui/GlassIcon';
import { DecorationSlot } from './DecorationSlot';
import { DECORATIONS } from './decorationRegistry';
import MenuNotes from './MenuNotes';
import { paletteStyle } from './menuPalettes';
import './GuestPage.css';

/**
 * A menu as guests see it, in its own colours: laid out for a phone, drawing only. What a
 * guest can do is passed in, so the Look tab's preview shows the same page without the
 * ordering. (The real guest page, PublicMenu, moves onto this in step 7 of the redesign.)
 */
export default function GuestPage({ menu, guest, action }: {
  menu: Menu;
  /** Who is ordering, under the menu's name. */
  guest?: ReactNode;
  /** The button on each drink. */
  action?: (recipe: Recipe) => ReactNode;
}) {
  const bottomArt = Boolean(DECORATIONS[menu.bottom_decoration]?.Art);
  return (
    <div className={`guest-page${bottomArt ? ' guest-page--bottom-art' : ''}`} style={paletteStyle(menu)}>
      <DecorationSlot position="top" name={menu.top_decoration} size={200} opacity={0.75} />
      <DecorationSlot position="bottom" name={menu.bottom_decoration} size={170} opacity={0.75} />
      <header className="guest-head">
        <p className="guest-kicker">Tonight’s menu</p>
        <h1 className="guest-title">{menu.name}</h1>
        {guest}
      </header>
      <ul className="guest-drinks">
        {menu.items.map(({ id, recipe }) => (
          <li key={id} className="guest-drink">
            <span className="guest-glass" aria-hidden="true">
              {recipe.glass ? <GlassIcon glass={recipe.glass} size={44} tooltip={false} /> : recipe.name.charAt(0).toUpperCase()}
            </span>
            <div className="guest-drink-text">
              <h2 className="guest-drink-name">{recipe.name}</h2>
              <p className="guest-drink-ingredients">{recipe.ingredients.map(ri => ri.ingredient.name).join(', ')}</p>
            </div>
            {action?.(recipe)}
          </li>
        ))}
      </ul>
      <MenuNotes notes={menu.notes} />
    </div>
  );
}
