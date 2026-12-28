import { useEffect, useState } from 'react';
import type { Ref } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useElementWidth } from '../../hooks/useElementWidth';
import { fetchMenuStats } from '../../services/cocktailsApi';
import type { DrinkStat, GuestStat, MenuStats as MenuStatsData } from '../../types/cocktails';
import { drinkColor, drinkVar } from '../../utils/drinkColors';
import Button from '../ui/Button';
import GlassIcon from '../ui/GlassIcon';
import LoadingSpinner from '../ui/LoadingSpinner';
import DrinkTile from './DrinkTile';
import { drawAsBars, favorite, formatSpan, GLASS_GAP, GLASS_SIZE } from './stats';
import './MenuStats.css';

const GUESTS_SHOWN = 15;

/** A drink's orders, drawn: a glass each, or a bar when the glasses wouldn't fit on one line. */
function Poured({ drink, most, bars, ref }: { drink: DrinkStat; most: number; bars: boolean; ref?: Ref<HTMLSpanElement> }) {
  if (drink.count === 0) return <span className="stats-poured muted">Nobody ordered this</span>;
  if (bars) {
    return (
      <span className="stats-poured" aria-hidden="true" ref={ref}>
        <span className="stats-bar" style={{ width: `${(drink.count / most) * 100}%` }} />
      </span>
    );
  }
  const color = drinkVar(drinkColor(drink));
  return (
    <span className="stats-poured" aria-hidden="true" ref={ref} style={{ gap: GLASS_GAP }}>
      {Array.from({ length: drink.count }, (_, i) => (drink.glass
        ? <GlassIcon key={i} glass={drink.glass} size={GLASS_SIZE} tooltip={false} liquid={color} />
        : <span key={i} className="stats-no-glass" style={{ background: color }} />))}
    </span>
  );
}

const drinksOf = (guest: GuestStat) =>
  guest.drinks.map(d => (d.count > 1 ? `${d.name} ×${d.count}` : d.name)).join(', ');

/** How a menu went: its favorite, every drink ordered, and who had what. */
export default function MenuStats() {
  const menuId = Number(useParams<{ id: string }>().id);
  const [stats, setStats] = useState<MenuStatsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAllGuests, setShowAllGuests] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [line, lineWidth] = useElementWidth<HTMLSpanElement>();

  // Refreshing swaps the numbers in place, so a look mid-party keeps your scroll position.
  useEffect(() => {
    let ignore = false;
    fetchMenuStats(menuId)
      .then(data => { if (!ignore) { setStats(data); setError(null); } })
      .catch(() => { if (!ignore) setError("Couldn't load the latest numbers."); })
      .finally(() => { if (!ignore) setLoading(false); });
    return () => { ignore = true; };
  }, [menuId, reloadKey]);

  const refresh = () => {
    setLoading(true);
    setReloadKey(k => k + 1);
  };

  if (!stats) {
    return (
      <div className="menu-stats">
        <Link to={`/menus/${menuId}`} className="back-link">← Back to the menu</Link>
        {error && <p className="form-error" role="alert">{error}</p>}
        {loading ? <LoadingSpinner label="Loading stats…" /> : <Button onClick={refresh}>Try again</Button>}
      </div>
    );
  }

  const span = formatSpan(stats.first_order_at, stats.last_order_at);
  const most = stats.drinks[0]?.count ?? 0;
  const bars = drawAsBars(stats.drinks, lineWidth);
  const removed = stats.drinks.filter(d => !d.on_menu).length;
  const guests = showAllGuests ? stats.guests : stats.guests.slice(0, GUESTS_SHOWN);
  const headline = stats.total_orders > 0 ? favorite(stats) : null;

  return (
    <div className="menu-stats">
      <Link to={`/menus/${menuId}`} className="back-link">← {stats.menu_name}</Link>
      <header className="stats-head">
        <h1 className="page-title">How it went</h1>
        {span && <p className="muted">{span}</p>}
        <Button onClick={refresh} disabled={loading}>Refresh</Button>
      </header>
      {error && <p className="form-error stats-error" role="alert">{error}</p>}

      {!headline ? (
        <div className="card stats-none">
          {stats.drinks.length === 0 ? (
            <>
              <h2 className="section-title">This menu has no drinks yet</h2>
              <Link to={`/menus/${menuId}`} className="btn btn-primary">Plan the menu</Link>
            </>
          ) : (
            <>
              <h2 className="section-title">No orders yet</h2>
              <p className="muted">They show up here once guests start ordering from the share link.</p>
            </>
          )}
        </div>
      ) : (
        <>
          <section className="stats-favorite" aria-label="The favorite">
            <DrinkTile recipe={{ ...stats.drinks[0], glass: stats.drinks[0].glass || null }} size={78} />
            <div>
              <h2>{headline.title}</h2>
              <p>{headline.detail}</p>
            </div>
          </section>

          <section className="card" aria-labelledby="stats-drinks">
            <h2 id="stats-drinks" className="section-title">{bars ? 'Drinks' : 'A glass for every drink'}</h2>
            <ul className="stats-drinks">
              {stats.drinks.map((drink, i) => (
                <li key={drink.recipe_id}>
                  <span className="stats-drink">
                    <Link to={`/recipes/${drink.recipe_id}`}>{drink.name}</Link>
                    {!drink.on_menu && <span className="tag tag--warm">Off the menu now</span>}
                  </span>
                  <Poured drink={drink} most={most} bars={bars} ref={i === 0 ? line : undefined} />
                  <span className="stats-count">{drink.count}</span>
                </li>
              ))}
            </ul>
            {removed > 0 && (
              <p className="stats-footnote muted">
                {removed === 1 ? 'One drink was' : `${removed} drinks were`} taken off the menu after being
                ordered. Those orders still count.
              </p>
            )}
          </section>

          <section aria-labelledby="stats-guests">
            <h2 id="stats-guests" className="section-title stats-guests-title">Guests · {stats.unique_guests}</h2>
            <ul className="stats-guests">
              {guests.map(guest => (
                <li key={guest.name} className="card card--sm">
                  <span className="stats-guest"><b>{guest.name}</b><span className="stats-count">{guest.count}</span></span>
                  <span className="muted">{drinksOf(guest)}</span>
                </li>
              ))}
            </ul>
            {stats.guests.length > GUESTS_SHOWN && (
              <Button className="stats-more" onClick={() => setShowAllGuests(v => !v)}>
                {showAllGuests ? 'Show fewer' : `Show all ${stats.guests.length} guests`}
              </Button>
            )}
            <p className="stats-footnote muted">
              Guests type their own name, so two people with the same name count as one.
            </p>
          </section>
        </>
      )}
    </div>
  );
}
