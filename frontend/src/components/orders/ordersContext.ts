import { createContext, useContext } from 'react';
import type { Order } from '../../types/cocktails';

export interface OrdersContextValue {
  /** Orders still to be made, oldest first. Null until the first answer. */
  waiting: Order[] | null;
  /** When the last check was tried: what "14 min" is counted from. */
  checkedAt: number;
  /** The last check didn't get through, so `waiting` may be behind. */
  failed: boolean;
  /** Check now, without waiting for the next turn. */
  check: () => Promise<void>;
  /** Mark orders as served. Resolves to false if any of them couldn't be. */
  serve: (ids: number[]) => Promise<boolean>;
  /** Cancel an order. Resolves to false if it couldn't be. */
  cancel: (id: number) => Promise<boolean>;
}

export const OrdersContext = createContext<OrdersContextValue | null>(null);

export function useOrders(): OrdersContextValue {
  const value = useContext(OrdersContext);
  if (!value) throw new Error('useOrders must be used inside OrdersProvider');
  return value;
}
