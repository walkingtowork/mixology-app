import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { declineStarterBar, fetchStarterBar } from '../../services/cocktailsApi';
import type { StarterBar } from '../../types/cocktails';
import { drinkColor, drinkVar } from '../../utils/drinkColors';
import Button from '../ui/Button';
import ConfirmModal from '../ui/ConfirmModal';
import GlassIcon from '../ui/GlassIcon';
import './Starter.css';

/**
 * "Start with a few classics?", on a new account's home page. `onGone` when there's nothing to
 * offer after all: turned down here, a recipe added since signing in, or it couldn't be loaded.
 */
export default function StarterOffer({ onGone }: { onGone: () => void }) {
  const { user, updateUser } = useAuth();
  const [bar, setBar] = useState<StarterBar | null>(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    fetchStarterBar()
      .then(b => { if (!ignore) { if (b.offered) setBar(b); else onGone(); } })
      .catch(() => { if (!ignore) onGone(); });
    return () => { ignore = true; };
  }, [onGone]);

  const decline = async () => {
    setAsking(false);
    setBusy(true);
    try {
      await declineStarterBar();
      if (user) updateUser({ ...user, offer_starter_bar: false });
      onGone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save that. Try again.");
      setBusy(false);
    }
  };

  // Holds the space, so the page doesn't jump when the drinks arrive.
  if (!bar) return <div className="home-menu home-menu--loading" />;

  return (
    <section className="card starter-offer" aria-labelledby="starter-offer-title">
      <div className="starter-shelf" aria-hidden="true">
        {bar.drinks.map(d => <GlassIcon key={d.name} glass={d.glass} size={60} tooltip={false} liquid={drinkVar(drinkColor(d))} />)}
      </div>
      <h2 id="starter-offer-title" className="starter-offer-title">Start with a few classics?</h2>
      <p className="muted">
        {bar.drinks.length} drinks and the {bar.ingredients.length} ingredients they use. You'll see the list
        before anything is added.
      </p>
      {error && <p role="alert" className="form-error">{error}</p>}
      <div className="starter-actions">
        <Link to="/starter-bar" className="btn btn-primary">See what's in it</Link>
        <Button variant="ghost" disabled={busy} onClick={() => setAsking(true)}>No thanks</Button>
      </div>
      {asking && (
        <ConfirmModal
          title="Start with an empty bar?"
          message="We won't offer these drinks again."
          confirmLabel="Yes, start empty"
          cancelLabel="Go back"
          onConfirm={decline}
          onCancel={() => setAsking(false)}
        />
      )}
    </section>
  );
}
