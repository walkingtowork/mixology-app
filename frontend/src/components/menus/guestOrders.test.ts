import { describe, expect, it } from 'vitest';
import type { Order } from '../../types/cocktails';
import { orderStatus } from './guestOrders';

const order = (name: string, is_fulfilled = false) => ({ recipe: { name }, is_fulfilled }) as Order;

describe('orderStatus', () => {
  it.each([
    ['nothing while orders are not known', null, null],
    ['nothing before a first order', [], null],
    ['the drink being made', [order('Negroni', true), order('Kabosu Drop')], 'Kabosu Drop · making it'],
    ['how many are being made', [order('Negroni'), order('Kabosu Drop')], '2 drinks · making them'],
    ['that all are served', [order('Negroni', true)], 'Your orders · all served'],
  ])('says %s', (_what, orders, words) => {
    expect(orderStatus(orders)).toBe(words);
  });
});
