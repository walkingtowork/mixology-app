import { describe, expect, it } from 'vitest';
import type { Order } from '../../types/cocktails';
import { batch, minutesSince, openOrder, waitLabel } from './queue';

const order = (id: number, recipeId: number) => ({ id, recipe: { id: recipeId } }) as Order;
const [a, b, c] = [order(1, 7), order(2, 8), order(3, 7)];

describe('which drink is open', () => {
  it('is the oldest until one is picked', () => {
    expect(openOrder([a, b, c], null)).toBe(a);
    expect(openOrder([a, b, c], { orderId: 2, recipeId: 8 })).toBe(b);
  });

  it('stays on the picked drink while someone else is waiting for it, then goes to the oldest', () => {
    expect(openOrder([b, c], { orderId: 1, recipeId: 7 })).toBe(c);
    expect(openOrder([b], { orderId: 1, recipeId: 7 })).toBe(b);
    expect(openOrder([], { orderId: 1, recipeId: 7 })).toBeUndefined();
  });
});

it('has no button for several when there is only one', () => {
  expect(batch([a], true)).toBeNull();
});

it('says how long an order has waited', () => {
  expect([0, 14, 60, 65].map(waitLabel)).toEqual(['just in', '14 min', '1 hr', '1 hr 5 min']);
  // A computer whose clock runs behind the server's.
  expect(minutesSince('2026-12-28T20:01:00Z', Date.parse('2026-12-28T20:00:00Z'))).toBe(0);
});
