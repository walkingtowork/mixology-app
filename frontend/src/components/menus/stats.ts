import type { DrinkStat, MenuStats } from '../../types/cocktails';

/** The size of a drawn glass, and the space between two, in px. */
export const GLASS_SIZE = 28;
export const GLASS_GAP = 2;

/**
 * Whether to draw bars instead of a glass per drink: when the drink ordered most has more glasses
 * than fit on one line of `lineWidth` px (0 is not measured yet). `drinks` come most ordered
 * first. All of a menu's drinks are drawn alike, so they compare.
 */
export const drawAsBars = (drinks: DrinkStat[], lineWidth: number) => {
  const most = drinks[0]?.count ?? 0;
  return lineWidth > 0 && most * (GLASS_SIZE + GLASS_GAP) - GLASS_GAP > lineWidth;
};

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** The headline: the drink ordered most, or the two that tied. */
export function favorite(stats: MenuStats): { title: string; detail: string } {
  const top = stats.drinks.filter(d => d.count > 0 && d.count === stats.drinks[0].count);
  const guests = plural(stats.unique_guests, 'guest');
  const all = plural(stats.total_orders, 'drink');
  if (top.length === 1) {
    return {
      title: `${top[0].name} was the favorite`,
      detail: `${top[0].count} of the ${all} your ${guests} ordered`,
    };
  }
  const each = `${top[0].count} each, of the ${all} your ${guests} ordered`;
  if (top.length === 2) return { title: `${top[0].name} and ${top[1].name} tied`, detail: each };
  return { title: `A ${top.length}-way tie`, detail: each };
}

/** "December 28 · 7:02 PM – 8:36 PM", or both dates when the orders span days. */
export function formatSpan(first: string | null, last: string | null): string | null {
  if (!first || !last) return null;
  const start = new Date(first);
  const end = new Date(last);
  const day = (d: Date) => d.toLocaleDateString(undefined, { month: 'long', day: 'numeric' });
  const time = (d: Date) => d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  return start.toDateString() === end.toDateString()
    ? `${day(start)} · ${time(start)} – ${time(end)}`
    : `${day(start)} – ${day(end)}`;
}
