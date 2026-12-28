import type { Order } from '../../types/cocktails';
import { useOrders } from './ordersContext';
import { LATE_MINUTES, minutesSince, waitLabel } from './queue';

/** How long an order has waited, in red once it's late. */
export default function WaitTag({ order }: { order: Order }) {
  const minutes = minutesSince(order.created_at, useOrders().checkedAt);
  return <span className={`tag ${minutes >= LATE_MINUTES ? 'tag--danger' : 'tag--plain'}`}>{waitLabel(minutes)}</span>;
}
