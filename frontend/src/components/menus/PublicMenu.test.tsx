import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../../services/cocktailsApi';
import { menu, negroni } from '../../test/fixtures';
import { renderAt } from '../../test/render';
import { CHECK_ORDERS_MS, ORDERED_MS } from './guestOrders';
import { PALETTES } from './menuPalettes';
import PublicMenu from './PublicMenu';

vi.mock('../../services/cocktailsApi');

const TOKEN = menu().share_token;
const order = (id: number, fulfilled = false) => ({
  id, recipe: negroni, menu_id: 3, guest_name: 'Sam', is_fulfilled: fulfilled, created_at: '2026-10-14T20:00:00Z',
});

function renderMenu() {
  return renderAt(`/share/${TOKEN}`, (
    <Routes><Route path="/share/:shareToken" element={<PublicMenu />} /></Routes>
  ));
}

beforeEach(() => {
  vi.mocked(api.fetchPublicMenu).mockResolvedValue(menu());
  vi.mocked(api.createGuestOrder).mockResolvedValue(order(1));
  vi.mocked(api.fetchGuestOrders).mockResolvedValue([]);
  vi.mocked(api.cancelGuestOrder).mockResolvedValue();
});

describe('PublicMenu', () => {
  it('offers ordering on the active menu', async () => {
    renderMenu();
    expect(await screen.findByRole('button', { name: 'Order Negroni' })).toBeInTheDocument();
  });

  it('shows the notes below the drinks, with headers and bullets but no Order buttons', async () => {
    vi.mocked(api.fetchPublicMenu).mockResolvedValue(menu({
      notes: '# Neat Pours\n- Hibiki Harmony\n- Choya Umeshu\n\nJust ask the bartender.',
    }));
    renderMenu();
    const notes = await screen.findByRole('region', { name: 'More from the bar' });
    expect(within(notes).getByRole('heading', { name: 'Neat Pours' })).toBeInTheDocument();
    expect(within(notes).getAllByRole('listitem').map(li => li.textContent))
      .toEqual(['Hibiki Harmony', 'Choya Umeshu']);
    expect(within(notes).getByText('Just ask the bartender.')).toBeInTheDocument();
    expect(within(notes).queryByRole('button')).not.toBeInTheDocument();
  });

  it('shows no notes section when the menu has none', async () => {
    renderMenu();
    expect(await screen.findByText('Negroni')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'More from the bar' })).not.toBeInTheDocument();
  });

  it('takes no orders on a menu that is not live, and says so', async () => {
    vi.mocked(api.fetchPublicMenu).mockResolvedValue(menu({ is_active: false }));
    renderMenu();
    expect(await screen.findByText('Negroni')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Order Negroni' })).not.toBeInTheDocument();
    expect(screen.getByText('Not taking orders right now')).toBeInTheDocument();
  });

  it("shows a drink's description when it has one", async () => {
    renderMenu();
    expect(await screen.findByText('Bitter, sweet, strong.')).toBeInTheDocument();
  });

  it("puts the browser's own edges in the menu's colour, and back on leaving", async () => {
    vi.mocked(api.fetchPublicMenu).mockResolvedValue(menu({ top_decoration: 'ghost' }));
    const { unmount } = renderMenu();
    await screen.findByText('Negroni');
    expect(document.body).toHaveStyle({ backgroundColor: PALETTES.night.bg });
    unmount();
    expect(document.body.style.backgroundColor).toBe('');
  });

  it('asks a first-time guest for their name, then orders with the share token', async () => {
    const { user } = renderMenu();
    await user.click(await screen.findByRole('button', { name: 'Order Negroni' }));
    await user.type(screen.getByLabelText('Your name'), ' Sam ');
    await user.click(screen.getByRole('button', { name: 'Order my drink' }));
    expect(api.createGuestOrder).toHaveBeenCalledWith(TOKEN, negroni.id, 'Sam');
    expect(await screen.findByRole('button', { name: 'Ordered Negroni' })).toBeDisabled();
  });

  it('orders straight away for a guest whose name is remembered', async () => {
    localStorage.setItem('barCart_guestName', 'Sam');
    const { user } = renderMenu();
    await user.click(await screen.findByRole('button', { name: 'Order Negroni' }));
    expect(api.createGuestOrder).toHaveBeenCalledWith(TOKEN, negroni.id, 'Sam');
  });

  it('shows why an order was refused', async () => {
    localStorage.setItem('barCart_guestName', 'Sam');
    vi.mocked(api.createGuestOrder).mockRejectedValue(new Error("This menu isn't taking orders right now."));
    const { user } = renderMenu();
    await user.click(await screen.findByRole('button', { name: 'Order Negroni' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("This menu isn't taking orders right now.");
    expect(screen.getByRole('button', { name: 'Order Negroni' })).toBeEnabled();
  });

  it('shows the order limit, then clears the message by itself', async () => {
    localStorage.setItem('barCart_guestName', 'Sam');
    const refusal = 'You already have 2 drinks on the way. You can order another once one is served.';
    vi.mocked(api.createGuestOrder).mockRejectedValue(new Error(refusal));
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const { user } = renderMenu();
      await user.click(await screen.findByRole('button', { name: 'Order Negroni' }));
      expect(await screen.findByRole('alert')).toHaveTextContent(refusal);
      await act(() => vi.advanceTimersByTimeAsync(6000));
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('sends one order for two quick taps', async () => {
    localStorage.setItem('barCart_guestName', 'Sam');
    let answer: (placed: ReturnType<typeof order>) => void = () => {};
    vi.mocked(api.createGuestOrder).mockReturnValue(new Promise(resolve => { answer = resolve; }));
    const { user } = renderMenu();
    const button = await screen.findByRole('button', { name: 'Order Negroni' });
    await user.dblClick(button);
    expect(api.createGuestOrder).toHaveBeenCalledTimes(1);
    await act(async () => answer(order(1)));
    expect(screen.getByRole('button', { name: 'Ordered Negroni' })).toBeDisabled();
  });

  it('lets the same drink be ordered again after a moment', async () => {
    localStorage.setItem('barCart_guestName', 'Sam');
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const { user } = renderMenu();
      await user.click(await screen.findByRole('button', { name: 'Order Negroni' }));
      expect(await screen.findByRole('button', { name: 'Ordered Negroni' })).toBeDisabled();
      await act(() => vi.advanceTimersByTimeAsync(ORDERED_MS));
      expect(screen.getByRole('button', { name: 'Order Negroni' })).toBeEnabled();
    } finally {
      vi.useRealTimers();
    }
  });

  it('has no status bar until something is ordered, then says it is being made', async () => {
    localStorage.setItem('barCart_guestName', 'Sam');
    const { user } = renderMenu();
    const button = await screen.findByRole('button', { name: 'Order Negroni' });
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    vi.mocked(api.fetchGuestOrders).mockResolvedValue([order(1)]);
    await user.click(button);
    expect(await screen.findByRole('button', { name: 'Negroni · making it' })).toBeInTheDocument();
  });

  it('notices by itself when the drink is served, then stops checking', async () => {
    localStorage.setItem('barCart_guestName', 'Sam');
    vi.mocked(api.fetchGuestOrders).mockResolvedValueOnce([order(1)]).mockResolvedValue([order(1, true)]);
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      renderMenu();
      await screen.findByRole('button', { name: 'Negroni · making it' });
      await act(() => vi.advanceTimersByTimeAsync(CHECK_ORDERS_MS));
      expect(screen.getByRole('button', { name: 'Your orders · all served' })).toBeInTheDocument();
      expect(api.fetchGuestOrders).toHaveBeenCalledTimes(2);
      await act(() => vi.advanceTimersByTimeAsync(3 * CHECK_ORDERS_MS));
      expect(api.fetchGuestOrders).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('checks as soon as the guest comes back to the page, and keeps the bar if that fails', async () => {
    localStorage.setItem('barCart_guestName', 'Sam');
    vi.mocked(api.fetchGuestOrders).mockResolvedValueOnce([order(1)]).mockRejectedValueOnce(new Error('offline'));
    renderMenu();
    await screen.findByRole('button', { name: 'Negroni · making it' });
    await act(async () => { fireEvent(document, new Event('visibilitychange')); });
    expect(api.fetchGuestOrders).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('button', { name: 'Negroni · making it' })).toBeInTheDocument();
  });

  it('ignores a check that was overtaken by a new order', async () => {
    localStorage.setItem('barCart_guestName', 'Sam');
    let answerLate: (orders: ReturnType<typeof order>[]) => void = () => {};
    vi.mocked(api.fetchGuestOrders)
      .mockReturnValueOnce(new Promise(resolve => { answerLate = resolve; }))
      .mockResolvedValue([order(1)]);
    const { user } = renderMenu();
    await user.click(await screen.findByRole('button', { name: 'Order Negroni' }));
    await screen.findByRole('button', { name: 'Negroni · making it' });
    await act(async () => answerLate([]));
    expect(screen.getByRole('button', { name: 'Negroni · making it' })).toBeInTheDocument();
  });

  it("lists the guest's own orders and cancels one", async () => {
    localStorage.setItem('barCart_guestName', 'Sam');
    vi.mocked(api.fetchGuestOrders).mockResolvedValue([order(1), order(2, true)]);
    const { user } = renderMenu();
    await user.click(await screen.findByRole('button', { name: 'Negroni · making it' }));
    expect(api.fetchGuestOrders).toHaveBeenCalledWith(TOKEN, 'Sam');
    const list = screen.getByRole('list', { name: 'Your orders' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    expect(within(list).getByText(/^Served/)).toBeInTheDocument();
    await user.click(within(list).getByRole('button', { name: 'Cancel Negroni' }));
    expect(api.cancelGuestOrder).toHaveBeenCalledWith(TOKEN, 1, 'Sam');
    await waitFor(() => expect(within(list).getAllByRole('listitem')).toHaveLength(1));
  });

  it('shows a drink as served when it was too late to cancel it', async () => {
    localStorage.setItem('barCart_guestName', 'Sam');
    vi.mocked(api.fetchGuestOrders).mockResolvedValueOnce([order(1)]).mockResolvedValue([order(1, true)]);
    vi.mocked(api.cancelGuestOrder).mockRejectedValue(new Error('This drink has already been served.'));
    const { user } = renderMenu();
    await user.click(await screen.findByRole('button', { name: 'Negroni · making it' }));
    await user.click(screen.getByRole('button', { name: 'Cancel Negroni' }));
    expect(await screen.findByText(/^Served/)).toBeInTheDocument();
  });

  it('Escape closes the orders and gives the bar its focus back', async () => {
    localStorage.setItem('barCart_guestName', 'Sam');
    vi.mocked(api.fetchGuestOrders).mockResolvedValue([order(1)]);
    const { user } = renderMenu();
    const bar = await screen.findByRole('button', { name: 'Negroni · making it' });
    await user.click(bar);
    expect(screen.getByRole('dialog', { name: 'Your orders' })).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(bar).toHaveFocus();
  });

  it('changing the name switches to the new name and leaves old orders behind', async () => {
    localStorage.setItem('barCart_guestName', 'Samm');
    vi.mocked(api.fetchGuestOrders).mockResolvedValueOnce([order(1)]).mockResolvedValue([]);
    const { user } = renderMenu();
    await user.click(await screen.findByRole('button', { name: 'Negroni · making it' }));
    await user.click(screen.getByRole('button', { name: 'Change name' }));
    expect(screen.getByText('Drinks you’ve already ordered stay under Samm.')).toBeInTheDocument();
    const input = screen.getByLabelText('Your name');
    expect(input).toHaveValue('Samm');
    await user.clear(input);
    await user.type(input, 'Sam');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(api.createGuestOrder).not.toHaveBeenCalled();
    expect(api.fetchGuestOrders).toHaveBeenLastCalledWith(TOKEN, 'Sam');
    expect(localStorage.getItem('barCart_guestName')).toBe('Sam');
    expect(await screen.findByText('No orders yet.')).toBeInTheDocument();
  });

  it('changes the name from the top of the menu too', async () => {
    localStorage.setItem('barCart_guestName', 'Sam');
    const { user } = renderMenu();
    await user.click(await screen.findByRole('button', { name: /Ordering as Sam/ }));
    await user.type(screen.getByLabelText('Your name'), 'my{Enter}');
    expect(await screen.findByRole('button', { name: /Ordering as Sammy/ })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('says so when the menu does not exist', async () => {
    vi.mocked(api.fetchPublicMenu).mockRejectedValue(new Error('Failed to fetch menu: 404'));
    renderMenu();
    expect(await screen.findByText('Menu not found.')).toBeInTheDocument();
  });

  it('offers another try when the menu could not be loaded', async () => {
    vi.mocked(api.fetchPublicMenu).mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const { user } = renderMenu();
    await user.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Negroni')).toBeInTheDocument();
  });
});
