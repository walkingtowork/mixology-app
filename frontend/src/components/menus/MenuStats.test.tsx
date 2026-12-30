import { screen, within } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as api from '../../services/cocktailsApi';
import { renderAt } from '../../test/render';
import type { DrinkStat, MenuStats as Stats } from '../../types/cocktails';
import { drinkVar } from '../../utils/drinkColors';
import MenuStats from './MenuStats';
import { drawAsBars, favorite, GLASS_GAP, GLASS_SIZE } from './stats';

vi.mock('../../services/cocktailsApi');

const drink = (recipe_id: number, name: string, count: number, on_menu = true): DrinkStat =>
  ({ recipe_id, name, count, on_menu, notes: null, garnish: '', garnish_art: '', glass: 'coupe', color: '', ingredients: [] });

const party: Stats = {
  menu_id: 3, menu_name: 'Friday Night', total_orders: 4, unique_guests: 2,
  first_order_at: '2026-12-28T20:00:00Z', last_order_at: '2026-12-28T21:00:00Z',
  drinks: [drink(7, 'Negroni', 3), drink(8, 'Aviation', 1, false), drink(9, 'Highball', 0)],
  guests: [
    { name: 'Ana', count: 3, drinks: [{ name: 'Negroni', count: 2 }, { name: 'Aviation', count: 1 }] },
    { name: 'Ben', count: 1, drinks: [{ name: 'Negroni', count: 1 }] },
  ],
};

/** The width `n` glasses take up on one line. */
const lineOf = (n: number) => n * GLASS_SIZE + (n - 1) * GLASS_GAP;

afterEach(() => { vi.restoreAllMocks(); });

function renderStats(stats: Stats) {
  vi.mocked(api.fetchMenuStats).mockResolvedValue(stats);
  return renderAt('/menus/3/stats', <Routes><Route path="/menus/:id/stats" element={<MenuStats />} /></Routes>);
}

describe('menu stats', () => {
  it('shows the favorite, every drink linked to its recipe, and who had what', async () => {
    renderStats(party);
    expect(await screen.findByRole('heading', { name: 'Negroni was the favorite' })).toBeInTheDocument();
    expect(screen.getByText('3 of the 4 drinks your 2 guests ordered')).toBeInTheDocument();
    const drinks = within(screen.getByRole('region', { name: 'A glass for every drink' }));
    expect(drinks.getByRole('link', { name: 'Negroni' })).toHaveAttribute('href', '/recipes/7');
    expect(drinks.getByText('Nobody ordered this')).toBeInTheDocument();
    expect(drinks.getByText('Off the menu now')).toBeInTheDocument();
    expect(screen.getByText('Negroni ×2, Aviation')).toBeInTheDocument();
  });

  it('pours each drink in its color, worked out or chosen', async () => {
    renderStats({ ...party, drinks: [
      { ...drink(7, 'Negroni', 1), color: 'blue' },
      { ...drink(8, 'Spritz', 1), ingredients: [{ id: 1, amount: 2, unit: 'oz', ingredient: { name: 'Aperol' } }] as unknown as DrinkStat['ingredients'] },
    ] });
    const rows = within(await screen.findByRole('region', { name: 'A glass for every drink' })).getAllByRole('listitem');
    expect(rows[0].innerHTML).toContain(drinkVar('blue'));
    expect(rows[1].innerHTML).toContain(drinkVar('orange'));
  });

  it('turns every drink into a bar once one has more glasses than fit on a line', async () => {
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(lineOf(3) - 1);
    renderStats(party);
    expect(await screen.findByRole('region', { name: 'Drinks' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'A glass for every drink' })).not.toBeInTheDocument();
  });

  it('keeps the glasses when the longest line just fits', async () => {
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(lineOf(3));
    renderStats(party);
    expect(await screen.findByRole('region', { name: 'A glass for every drink' })).toBeInTheDocument();
    expect(drawAsBars([drink(7, 'Negroni', 4)], lineOf(3))).toBe(true);
  });

  it('offers another try when it fails to load', async () => {
    vi.mocked(api.fetchMenuStats).mockRejectedValueOnce(new Error('offline')).mockResolvedValue(party);
    const { user } = renderAt('/menus/3/stats', <Routes><Route path="/menus/:id/stats" element={<MenuStats />} /></Routes>);
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load");
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('How it went')).toBeInTheDocument();
  });

  it('says when drinks tied', () => {
    const tied = { ...party, drinks: [drink(7, 'Negroni', 2), drink(8, 'Aviation', 2)] };
    expect(favorite(tied).title).toBe('Negroni and Aviation tied');
    expect(favorite({ ...tied, drinks: [...tied.drinks, drink(9, 'Highball', 2)] }).title).toBe('A 3-way tie');
  });
});
