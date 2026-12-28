import { useEffect, useState } from 'react';
import { fetchOrders } from '../../services/cocktailsApi';
import type { Order } from '../../types/cocktails';

const time = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

/** What has been served, folded away under the queue. `queue` names the orders waiting: a change to it is the cue to look again. */
export default function ServedOrders({ queue }: { queue: string }) {
  const [served, setServed] = useState<Order[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let ignore = false;
    fetchOrders({ today: true, fulfilled: true })
      .then(orders => { if (!ignore) setServed(orders); })
      // Only a record: the queue is what matters, and it reports its own trouble.
      .catch(() => {});
    return () => { ignore = true; };
  }, [queue]);

  if (served.length === 0) return null;

  return (
    <section className="served">
      <button type="button" className="served-toggle" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <span>Served · {served.length}</span>
        <span className="served-show">{open ? 'Hide' : 'Show'}</span>
      </button>
      {open && (
        <ul className="served-list" aria-label="Served orders">
          {[...served].reverse().map(o => (
            <li key={o.id}>
              <span><b>{o.recipe.name}</b> <span className="muted">{o.guest_name}</span></span>
              <span className="muted">{time(o.created_at)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
