import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchMenu, fetchMenus } from '../services/cocktailsApi';
import type { Menu } from '../types/cocktails';
import { drinkColor, drinkVar, tintStyle } from '../utils/drinkColors';
import { letterOf } from '../utils/letters';
import GlassIcon from './ui/GlassIcon';

/** How many drinks the home page shows; the full menu has the rest. */
export const MAX_DRINKS = 10;
/** Four rows of two: as many as fit a small phone without scrolling. */
export const MAX_DRINKS_PHONE = 8;

type State =
  | { status: 'loading' }
  | { status: 'failed' }
  | { status: 'none'; hasMenus: boolean }
  | { status: 'ready'; menu: Menu };

async function load(): Promise<State> {
  const menus = await fetchMenus();
  const active = menus.find(m => m.is_active);
  if (!active) return { status: 'none', hasMenus: menus.length > 0 };
  return { status: 'ready', menu: await fetchMenu(active.id) };   // the list leaves out the drinks
}

/** The active menu on the home page: each of its drinks one click from its recipe. */
export default function ActiveMenu({ max }: { max: number }) {
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    let ignore = false;
    load()
      .then(s => { if (!ignore) setState(s); })
      .catch(() => { if (!ignore) setState({ status: 'failed' }); });
    return () => { ignore = true; };
  }, []);

  // Holds the space, so the glasses below don't jump when the drinks arrive.
  if (state.status === 'loading') return <div className="home-menu home-menu--loading" />;

  if (state.status === 'failed') {
    return (
      <div className="home-menu home-menu-note">
        <p role="alert">Couldn't load the current menu.</p>
        <Link to="/menus">Go to Menus</Link>
      </div>
    );
  }

  if (state.status === 'none') {
    return (
      <div className="home-menu home-menu-note">
        <p>No menu is active right now.</p>
        {state.hasMenus ? <Link to="/menus">Pick one in Menus</Link> : <Link to="/menus/new">Make your first menu</Link>}
      </div>
    );
  }

  const { menu } = state;
  const more = menu.items.length - max;
  return (
    <section className="home-menu" aria-labelledby="home-menu-name">
      <div className="home-menu-head">
        <div>
          <p className="home-menu-label">On the menu now</p>
          <h2 className="home-menu-name" id="home-menu-name">{menu.name}</h2>
        </div>
        <Link to={`/menus/${menu.id}`} className="home-menu-full">Full menu →</Link>
      </div>

      {menu.items.length === 0 ? (
        <p className="home-menu-note">No drinks on it yet.</p>
      ) : (
        <ul className="home-drinks">
          {menu.items.slice(0, max).map(({ id, recipe }) => (
            <li key={id}>
              <Link to={`/recipes/${recipe.id}`} className="home-drink">
                <span className="home-drink-tile" style={recipe.glass ? undefined : tintStyle(drinkColor(recipe))}>
                  {recipe.glass
                    ? <GlassIcon glass={recipe.glass} size={44} tooltip={false} liquid={drinkVar(drinkColor(recipe))} />
                    : <span aria-hidden="true">{letterOf(recipe.name)}</span>}
                </span>
                <span className="home-drink-name">{recipe.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {more > 0 && <Link to={`/menus/${menu.id}`} className="home-menu-more">+ {more} more on the full menu</Link>}
    </section>
  );
}
