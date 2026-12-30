import { useCallback, useEffect, useRef, useState } from 'react';
import { cancelGuestOrder, createGuestOrder, fetchGuestOrders } from '../../services/cocktailsApi';
import type { GuestOrder } from '../../types/cocktails';
import { CHECK_ORDERS_MS, waitingFor } from './guestOrders';

/**
 * A guest's own orders on a shared menu, kept up to date while a drink is being made.
 * `orders` is null until they are known. A failed check keeps what was there, and is tried again.
 */
export function useGuestOrders(shareToken: string, guestName: string) {
  // Kept with the name they belong to: a changed name has its own orders.
  const [known, setKnown] = useState<{ name: string; list: GuestOrder[] } | null>(null);
  const orders = known?.name === guestName ? known.list : null;
  // Counts every load and change, so an answer that was overtaken by a newer one is ignored.
  const latest = useRef(0);

  const load = useCallback((name: string) => {
    const turn = ++latest.current;
    return fetchGuestOrders(shareToken, name)
      .then(list => { if (turn === latest.current) setKnown({ name, list }); })
      // Keep the last answer; the next check may get through.
      .catch(() => {});
  }, [shareToken]);

  useEffect(() => { if (guestName) void load(guestName); }, [load, guestName]);

  const checking = guestName !== '' && (orders === null || waitingFor(orders).length > 0);
  useEffect(() => {
    if (!checking) return;
    const check = () => { if (!document.hidden) void load(guestName); };
    const timer = setInterval(check, CHECK_ORDERS_MS);
    // A phone taken out of a pocket shows the answer at once.
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [checking, load, guestName]);

  /** The name is passed in: a first order is placed in the same breath as giving it. */
  const place = async (recipeId: number, name: string) => {
    const order = await createGuestOrder(shareToken, recipeId, name);
    latest.current++;
    setKnown(prev => ({
      name,
      list: [...(prev?.name === name ? prev.list : []).filter(o => o.id !== order.id), order],
    }));
    void load(name);
  };

  const cancel = async (orderId: number) => {
    try {
      await cancelGuestOrder(shareToken, orderId, guestName);
      latest.current++;
      setKnown(prev => prev && { ...prev, list: prev.list.filter(o => o.id !== orderId) });
    } catch {
      // Most likely served in the meantime; show what the bar has now.
      await load(guestName);
    }
  };

  return { orders, place, cancel };
}
