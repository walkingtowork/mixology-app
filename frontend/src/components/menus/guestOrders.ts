import type { GuestOrder } from '../../types/cocktails';

/** How long between checks for a served drink, while one is being made. A whole party shares one
 *  address, and the server's limit on it (settings.py, `anon`) has to cover everyone's phone. */
export const CHECK_ORDERS_MS = 30_000;

/** How long a drink's button says "Ordered" before it can be ordered again. Its border drains
 *  away over the same time. */
export const ORDERED_MS = 3_000;

export const waitingFor = (orders: GuestOrder[] | null): GuestOrder[] => (orders ?? []).filter(o => !o.is_fulfilled);

/** The status bar's words, or null when there's nothing to say. */
export function orderStatus(orders: GuestOrder[] | null): string | null {
  if (!orders?.length) return null;
  const waiting = waitingFor(orders);
  if (waiting.length === 0) return 'Your orders · all served';
  if (waiting.length === 1) return `${waiting[0].recipe.name} · making it`;
  return `${waiting.length} drinks · making them`;
}
