import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { addStarterBar, fetchStarterBar } from '../../services/cocktailsApi';
import type { StarterBar } from '../../types/cocktails';
import { drinkColor, drinkVar, ingredientColor } from '../../utils/drinkColors';
import Bottle from '../ingredients/Bottle';
import Button from '../ui/Button';
import GlassIcon from '../ui/GlassIcon';
import LoadingSpinner from '../ui/LoadingSpinner';
import { missing, needs } from './starter';
import './Starter.css';

/**
 * Everything in the starter bar, before any of it is added: tick the bottles you have, and see
 * which drinks they make. The rest are added empty.
 */
export default function StarterBarPage() {
  const { user, updateUser } = useAuth();
  const navigate = useNavigate();
  const [bar, setBar] = useState<StarterBar | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [have, setHave] = useState<ReadonlySet<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    fetchStarterBar()
      .then(b => { if (!ignore) setBar(b); })
      .catch(err => { if (!ignore) setLoadError(err instanceof Error ? err.message : 'Failed to load'); });
    return () => { ignore = true; };
  }, []);

  const back = <Link to="/" className="back-link">‹ Home</Link>;
  if (loadError) return <div className="page starter">{back}<p role="alert" className="form-error">{loadError}</p></div>;
  if (!bar) return <LoadingSpinner label="Loading…" />;
  // Added or turned down already (an old link, or the browser's Back).
  if (!bar.offered) return <Navigate to="/" replace />;

  const toggle = (name: string) => setHave(cur => {
    const next = new Set(cur);
    if (!next.delete(name)) next.add(name);
    return next;
  });

  const add = async () => {
    setSaving(true);
    setError(null);
    try {
      await addStarterBar([...have]);
      if (user) updateUser({ ...user, offer_starter_bar: false });
      // In place of this page, which has nothing left to offer.
      navigate('/recipes', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't add the starter bar");
      setSaving(false);
    }
  };

  const drinks = bar.drinks.map(drink => ({ drink, lacks: missing(drink, have) }));
  const ready = drinks.filter(d => !d.lacks.length).length;
  const all = have.size === bar.ingredients.length;

  return (
    <div className="page starter">
      <header className="starter-head">
        {back}
        <h1 className="page-title">Which of these do you have?</h1>
        <p className="muted">Tick what's in your bar. The rest are added as empty bottles, and you can change any of it later.</p>
      </header>

      <div className="starter-grid">
        <div className="starter-bottles" role="group" aria-label="Ingredients">
          {bar.ingredients.map(i => {
            const ticked = have.has(i.name);
            return (
              <label key={i.name} className="starter-bottle">
                <input type="checkbox" checked={ticked} onChange={() => toggle(i.name)} />
                <Bottle level={ticked ? 100 : 0} color={ingredientColor(i)} size={78} />
                <span className="starter-bottle-name">{i.name}</span>
              </label>
            );
          })}
        </div>

        <section className="card starter-drinks" aria-label="Drinks">
          <ul>
            {drinks.map(({ drink, lacks }) => (
              <li key={drink.name} data-ready={!lacks.length || undefined}>
                <span className="starter-drink-tile" aria-hidden="true">
                  <GlassIcon glass={drink.glass} size={36} tooltip={false} liquid={drinkVar(drinkColor(drink))} />
                </span>
                <span>
                  <b>{drink.name}</b>
                  <span className="starter-needs muted">{needs(lacks)}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {error && <p role="alert" className="form-error">{error}</p>}
      <footer className="starter-foot">
        <p className="section-title" role="status">You can make {ready} of the {bar.drinks.length}</p>
        <div className="starter-actions">
          <Button
            variant="ghost" disabled={saving}
            onClick={() => setHave(new Set(all ? [] : bar.ingredients.map(i => i.name)))}
          >
            {all ? 'Untick them all' : 'I have them all'}
          </Button>
          <Button variant="primary" disabled={saving} onClick={add}>
            {saving ? 'Adding…' : `Add ${bar.drinks.length} drinks and ${bar.ingredients.length} ingredients`}
          </Button>
        </div>
      </footer>
    </div>
  );
}
