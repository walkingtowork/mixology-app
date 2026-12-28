import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchMenus } from '../../services/cocktailsApi';
import type { Menu } from '../../types/cocktails';
import LoadingSpinner from '../ui/LoadingSpinner';
import MenuCover from './MenuCover';
import { LiveTag } from './PlannerHeader';
import { drinkCount } from './planner';
import './MenuList.css';

/** /menus: every menu as a card in its own colours, the live one first, then the newest. */
export default function MenuList() {
  const [menus, setMenus] = useState<Menu[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let ignore = false;
    fetchMenus()
      .then(all => { if (!ignore) setMenus([...all].sort((a, b) => Number(b.is_active) - Number(a.is_active))); })
      .catch(() => { if (!ignore) setFailed(true); });
    return () => { ignore = true; };
  }, []);

  if (!menus && !failed) return <LoadingSpinner label="Loading your menus…" />;

  return (
    <div className="page menu-list">
      <header className="menu-list-head">
        <h1 className="page-title">Menus</h1>
        <Link to="/menus/new" className="btn btn-primary">+ New menu</Link>
      </header>

      {failed && <p role="alert" className="form-error">Your menus didn't load. Reload the page to try again.</p>}
      {menus?.length === 0 && <p className="muted">No menus yet. Make one, add a few drinks, and share it with your guests.</p>}

      {menus && menus.length > 0 && (
        <ul className="menu-cards">
          {menus.map(menu => (
            <li key={menu.id}>
              <Link to={`/menus/${menu.id}`} className="menu-card">
                <MenuCover menu={menu} className="menu-card-cover">
                  <h2 className="menu-card-name">{menu.name}</h2>
                  <p className="menu-card-meta">
                    {drinkCount(menu.item_count)} · {new Date(menu.created_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
                  </p>
                  {menu.is_active && <LiveTag menu={menu} />}
                </MenuCover>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
