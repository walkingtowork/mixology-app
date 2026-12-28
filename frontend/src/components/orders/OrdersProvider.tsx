import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { cancelOrder, fetchOrders, fulfillOrder } from '../../services/cocktailsApi';
import type { Order } from '../../types/cocktails';
import { OrdersContext } from './ordersContext';
import { CHECK_ORDERS_MS } from './queue';

/**
 * The orders waiting to be made, checked in the background while the app is open and on
 * screen. One copy for the whole app, so the nav's count and the Orders page always agree.
 */
export default function OrdersProvider({ children }: { children: ReactNode }) {
  const [waiting, setWaiting] = useState<Order[] | null>(null);
  const [checkedAt, setCheckedAt] = useState(() => Date.now());
  const [failed, setFailed] = useState(false);
  // Counts every check and change, so an answer that was overtaken by a newer one is ignored:
  // a check already under way when an order is served would put it back.
  const latest = useRef(0);

  const check = useCallback(() => {
    const turn = ++latest.current;
    const settle = (ok: boolean, orders?: Order[]) => {
      if (turn !== latest.current) return;
      if (orders) setWaiting(orders);
      setFailed(!ok);
      setCheckedAt(Date.now());
    };
    return fetchOrders({ today: true, fulfilled: false })
      .then(orders => settle(true, orders))
      .catch(() => settle(false));
  }, []);

  useEffect(() => {
    void check();
    const checkIfSeen = () => { if (!document.hidden) void check(); };
    const timer = setInterval(checkIfSeen, CHECK_ORDERS_MS);
    // A phone picked back up shows what came in meanwhile at once.
    document.addEventListener('visibilitychange', checkIfSeen);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', checkIfSeen);
    };
  }, [check]);

  /** Runs a change for each id and drops the ones that went through. */
  const settleOrders = useCallback(async (ids: number[], change: (id: number) => Promise<unknown>) => {
    const results = await Promise.allSettled(ids.map(id => change(id)));
    const gone = ids.filter((_, i) => results[i].status === 'fulfilled');
    latest.current++;
    setWaiting(prev => prev && prev.filter(o => !gone.includes(o.id)));
    // Catches up on what came in meanwhile, or on why a change was refused (most likely the
    // guest cancelled first).
    void check();
    return gone.length === ids.length;
  }, [check]);

  const value = useMemo(() => ({
    waiting,
    checkedAt,
    failed,
    check,
    serve: (ids: number[]) => settleOrders(ids, fulfillOrder),
    cancel: (id: number) => settleOrders([id], cancelOrder),
  }), [waiting, checkedAt, failed, check, settleOrders]);

  return <OrdersContext value={value}>{children}</OrdersContext>;
}
