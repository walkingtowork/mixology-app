import type { Order } from '../../types/cocktails';

/** How often the app checks for new orders while it is on screen. */
export const CHECK_ORDERS_MS = 15_000;

/** Waiting this long, an order is marked as late. */
export const LATE_MINUTES = 10;

/** The order that is open, and its drink: the drink's card outlives the order. */
export interface Opened {
  orderId: number;
  recipeId: number;
}

/**
 * The order whose drink is showing: the one already open; once that is served, the next for
 * the same drink, so the card stays put while a round of it is handed out; then the oldest.
 */
export function openOrder(waiting: Order[], opened: Opened | null): Order | undefined {
  return waiting.find(o => o.id === opened?.orderId)
    ?? waiting.find(o => o.recipe.id === opened?.recipeId)
    ?? waiting[0];
}

/** Everyone waiting for the same drink, longest first. */
export const sameDrink = (waiting: Order[], order: Order): Order[] =>
  waiting.filter(o => o.recipe.id === order.recipe.id);

/** What the button for several at once serves: the pair just made when doubled, or everyone. */
export function batch(orders: Order[], doubled: boolean): { orders: Order[]; label: string } | null {
  if (orders.length < 2) return null;
  if (orders.length === 2) return { orders, label: 'Both served' };
  if (doubled) return { orders: orders.slice(0, 2), label: 'First 2 served' };
  return { orders, label: `All ${orders.length} served` };
}

export const minutesSince = (iso: string, now: number): number =>
  Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000));

/** "just in", "14 min", "1 hr 5 min". */
export function waitLabel(minutes: number): string {
  if (minutes < 1) return 'just in';
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)} hr${rest ? ` ${rest} min` : ''}`;
}
