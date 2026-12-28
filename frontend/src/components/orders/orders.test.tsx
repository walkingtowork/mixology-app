// The Orders page inside the whole app, since the nav's count and the page share one list.
import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../App';
import * as api from '../../services/cocktailsApi';
import { negroni, user as host } from '../../test/fixtures';
import { asPhone } from '../../test/media';
import { renderAt } from '../../test/render';
import type { Order, Recipe } from '../../types/cocktails';
import { PAGE_SCROLLER_ID } from '../../utils/pageScroll';
import { CHECK_ORDERS_MS } from './queue';

vi.mock('../../services/cocktailsApi');

const measure = (id: number, amount: number, name: string) =>
  ({ id, amount, unit: 'oz', ingredient: { id, name } }) as Recipe['ingredients'][number];

const drinks: Record<string, Recipe> = {
  negroni: { ...negroni, glass: 'rocks', garnish: 'Orange twist', ingredients: [measure(1, 0.75, 'Gin'), measure(2, 1, 'Campari')] },
  aviation: { ...negroni, id: 8, name: 'Aviation', glass: 'coupe', ingredients: [measure(3, 2, 'Dry gin')] },
};

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const order = (id: number, guest_name: string, drink: string, minutes: number): Order =>
  ({ id, guest_name, recipe: drinks[drink], menu_id: 3, is_fulfilled: false, created_at: ago(minutes) });

/** What the server holds; serving and cancelling change it, as they would. */
let waiting: Order[];
let served: Order[];

beforeEach(() => {
  waiting = [order(1, 'Ana', 'negroni', 14), order(2, 'Ben', 'aviation', 9), order(3, 'Cy', 'negroni', 3)];
  served = [];
  vi.mocked(api.fetchSession).mockResolvedValue(host);
  vi.mocked(api.fetchOrders).mockImplementation(async p => (p?.fulfilled ? served : waiting));
  vi.mocked(api.fulfillOrder).mockImplementation(async id => {
    const done = waiting.find(o => o.id === id)!;
    waiting = waiting.filter(o => o.id !== id);
    served = [...served, done];
    return done;
  });
  vi.mocked(api.cancelOrder).mockImplementation(async id => { waiting = waiting.filter(o => o.id !== id); });
});

afterEach(() => { vi.unstubAllGlobals(); });

const queue = () => screen.findByRole('list', { name: 'Waiting orders' });
const rows = async () => within(await queue()).getAllByRole('button', { name: /(Negroni|Aviation)(Ana|Ben|Cy|Di)/ }).map(b => b.textContent);
const guests = (drink: string) => within(screen.getByRole('list', { name: `Waiting for ${drink}` })).getAllByRole('listitem');

describe('the queue', () => {
  it('opens the longest waiting drink, with everyone who ordered it', async () => {
    renderAt('/orders', <App />);
    expect(await rows()).toEqual(['NegroniAna14 min', 'AviationBen9 min', 'NegroniCy3 min']);
    const card = screen.getByRole('region', { name: 'Open drink' });
    expect(within(card).getByRole('heading', { name: 'Negroni' })).toBeInTheDocument();
    expect(within(card).getByText('Orange twist')).toBeInTheDocument();
    expect(guests('Negroni').map(li => li.textContent)).toEqual([
      expect.stringContaining('Ana'), expect.stringContaining('Cy'),
    ]);
  });

  it('makes two at once: double the amounts, serve both, and only the other drink is left', async () => {
    const { user } = renderAt('/orders', <App />);
    await queue();
    expect(screen.getByText('¾ oz')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Double the amounts' }));
    expect(screen.getByText('1½ oz')).toBeInTheDocument();
    expect(screen.getByText('2 oz')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Both served' }));
    await waitFor(async () => expect(await rows()).toEqual(['AviationBen9 min']));
    expect(vi.mocked(api.fulfillOrder).mock.calls).toEqual([[1], [3]]);
    // The next drink opens by itself, in single amounts.
    expect(screen.getByRole('heading', { name: 'Aviation' })).toBeInTheDocument();
    expect(screen.getByText('2 oz')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Double the amounts' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('link', { name: 'Orders, 1 waiting' })).toBeInTheDocument();
  });

  it('serves the first two of three when doubled, and everyone when not', async () => {
    waiting.push(order(4, 'Di', 'negroni', 1));
    const { user } = renderAt('/orders', <App />);
    expect(await screen.findByRole('button', { name: 'All 3 served' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Double the amounts' }));
    await user.click(screen.getByRole('button', { name: 'First 2 served' }));
    await waitFor(async () => expect(await rows()).toEqual(['AviationBen9 min', 'NegroniDi1 min']));
  });

  it('keeps the drink open until everyone waiting for it is served', async () => {
    const { user } = renderAt('/orders', <App />);
    await user.click(await screen.findByRole('button', { name: 'Served, Ana' }));
    await waitFor(async () => expect(await rows()).toHaveLength(2));
    expect(screen.getByRole('heading', { name: 'Negroni' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Served, Cy' }));
    expect(await screen.findByRole('heading', { name: 'Aviation' })).toBeInTheDocument();
  });

  it('asks before cancelling an order', async () => {
    const { user } = renderAt('/orders', <App />);
    await user.click(await screen.findByRole('button', { name: "Cancel Cy's order" }));
    expect(api.cancelOrder).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Cancel order' }));
    await waitFor(async () => expect(await rows()).toEqual(['NegroniAna14 min', 'AviationBen9 min']));
    expect(api.cancelOrder).toHaveBeenCalledWith(3);
  });

  it('says so when an order could not be served, and keeps it', async () => {
    vi.mocked(api.fulfillOrder).mockRejectedValue(new Error('Failed to fulfill order'));
    const { user } = renderAt('/orders', <App />);
    await user.click(await screen.findByRole('button', { name: 'Served, Ana' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("didn't go through");
    expect(await rows()).toHaveLength(3);
  });

  it('lists what has been served', async () => {
    served = [order(9, 'Eve', 'aviation', 40)];
    const { user } = renderAt('/orders', <App />);
    await user.click(await screen.findByRole('button', { name: /Served · 1/ }));
    expect(within(screen.getByRole('list', { name: 'Served orders' })).getByText('Eve')).toBeInTheDocument();
  });
});

describe('checking for new orders', () => {
  it('never swaps the drink being made for a new order of one already finished', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const { user } = renderAt('/orders', <App />);
      await user.click(await screen.findByRole('button', { name: 'Both served' }));
      expect(await screen.findByRole('heading', { name: 'Aviation' })).toBeInTheDocument();
      waiting = [...waiting, order(4, 'Di', 'negroni', 0)];
      await act(() => vi.advanceTimersByTimeAsync(CHECK_ORDERS_MS));
      expect(await rows()).toHaveLength(2);
      expect(screen.getByRole('heading', { name: 'Aviation' })).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('finds a new order by itself, on the page and in the nav', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      waiting = [];
      renderAt('/orders', <App />);
      expect(await screen.findByText('Nothing waiting')).toBeInTheDocument();
      waiting = [order(4, 'Di', 'aviation', 0)];
      await act(() => vi.advanceTimersByTimeAsync(CHECK_ORDERS_MS));
      expect(await rows()).toEqual(['AviationDijust in']);
      expect(screen.getByRole('link', { name: 'Orders, 1 waiting' })).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('checks at once when asked', async () => {
    const { user } = renderAt('/orders', <App />);
    expect(await rows()).toHaveLength(3);
    waiting = [...waiting, order(4, 'Di', 'aviation', 0)];
    await user.click(screen.getByRole('button', { name: 'Check for new orders' }));
    await waitFor(async () => expect(await rows()).toHaveLength(4));
  });

  it('says when a check fails, keeps the queue, and recovers', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      renderAt('/orders', <App />);
      await queue();
      vi.mocked(api.fetchOrders).mockRejectedValue(new Error('offline'));
      await act(() => vi.advanceTimersByTimeAsync(CHECK_ORDERS_MS));
      expect(screen.getByRole('alert')).toHaveTextContent('Still trying');
      expect(await rows()).toHaveLength(3);
      vi.mocked(api.fetchOrders).mockResolvedValue(waiting);
      await act(() => vi.advanceTimersByTimeAsync(CHECK_ORDERS_MS));
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('offers another try when the first load fails', async () => {
    vi.mocked(api.fetchOrders).mockRejectedValue(new Error('offline'));
    const { user } = renderAt('/orders', <App />);
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load your orders");
    vi.mocked(api.fetchOrders).mockResolvedValue(waiting);
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await rows()).toHaveLength(3);
  });
});

describe('on a phone', () => {
  /** Where the page is sent, with every row 100px below the last and nothing scrolled. */
  const watchScroll = () => {
    const page = document.getElementById(PAGE_SCROLLER_ID)!;
    const scrollTo = vi.fn();
    page.scrollTo = scrollTo;
    vi.spyOn(HTMLLIElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLLIElement) {
      return { top: 100 * (1 + [...this.parentElement!.children].indexOf(this)) } as DOMRect;
    });
    return () => scrollTo.mock.calls.map(([to]) => to.top);
  };

  it('moves an opened drink up under the top bar, and goes back to the start when it closes', async () => {
    asPhone();
    const { user } = renderAt('/orders', <App />);
    await queue();
    const sentTo = watchScroll();
    await user.click(screen.getByRole('button', { name: /AviationBen/ }));
    expect(sentTo()).toHaveLength(1);
    expect(sentTo()[0]).toBeGreaterThan(0);
    await user.click(screen.getByRole('button', { name: /AviationBen/ }));
    expect(sentTo().slice(1)).toEqual([0]);
  });

  it('goes back to the start once everyone waiting for the drink is served', async () => {
    asPhone();
    const { user } = renderAt('/orders', <App />);
    await user.click(await screen.findByRole('button', { name: /AviationBen/ }));
    const sentTo = watchScroll();
    await user.click(screen.getByRole('button', { name: 'Served, Ben' }));
    await waitFor(() => expect(sentTo()).toEqual([0]));
    expect(guests('Negroni')).toHaveLength(2);
  });

  it("follows the drink to the next guest's row while some are still waiting for it", async () => {
    asPhone();
    const { user } = renderAt('/orders', <App />);
    await queue();
    const sentTo = watchScroll();
    await user.click(screen.getByRole('button', { name: 'Served, Ana' }));   // Cy's is the last row
    await waitFor(() => expect(sentTo()).toHaveLength(1));
    expect(sentTo()[0]).toBeGreaterThan(100);
  });

  it('opens the drink inside the queue, the same drink further down staying folded', async () => {
    asPhone();
    const { user } = renderAt('/orders', <App />);
    expect(await rows()).toHaveLength(3);
    expect(guests('Negroni')).toHaveLength(2);
    expect(screen.queryByRole('region', { name: 'Open drink' })).not.toBeInTheDocument();
    const open = () => within(screen.getByRole('list', { name: 'Waiting orders' })).getAllByRole('button', { expanded: true });
    expect(open()).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: /AviationBen/ }));
    expect(guests('Aviation')).toHaveLength(1);
    expect(open()).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: /AviationBen/ }));   // and folds away again
    expect(screen.queryByRole('list', { name: 'Waiting for Aviation' })).not.toBeInTheDocument();
  });
});
