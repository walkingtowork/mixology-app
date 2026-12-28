import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../services/cocktailsApi';
import { menu, negroni } from '../test/fixtures';
import { asPhone } from '../test/media';
import { renderAt } from '../test/render';
import type { GlassType, MenuItem } from '../types/cocktails';
import { MAX_DRINKS, MAX_DRINKS_PHONE } from './ActiveMenu';
import HomePage from './HomePage';

vi.mock('../services/cocktailsApi');

const drink = (id: number, name: string, glass: GlassType | null = null): MenuItem =>
  ({ id: id * 10, order: id, recipe: { ...negroni, id, name, glass } });

const friday = menu({ items: [drink(1, 'Negroni', 'rocks'), drink(2, 'Aviation')] });
const old = menu({ id: 4, name: 'Last Month', is_active: false });

const current = () => screen.findByRole('region', { name: 'Friday Night' });

beforeEach(() => {
  vi.mocked(api.fetchRecipes).mockResolvedValue([negroni]);
  vi.mocked(api.fetchIngredients).mockResolvedValue([]);
  vi.mocked(api.fetchCategories).mockResolvedValue([]);
  vi.mocked(api.fetchMenus).mockResolvedValue([old, friday]);
  vi.mocked(api.fetchMenu).mockResolvedValue(friday);
});

afterEach(() => { vi.unstubAllGlobals(); });

describe('the home page', () => {
  it("shows the active menu's drinks, each opening its recipe", async () => {
    renderAt('/', <HomePage />);
    const drinks = within(await current()).getAllByRole('listitem').map(li => within(li).getByRole('link'));
    expect(api.fetchMenu).toHaveBeenCalledWith(3);
    expect(drinks.map(a => a.getAttribute('href'))).toEqual(['/recipes/1', '/recipes/2']);
    expect(drinks[0]).toHaveAccessibleName('Negroni');
    expect(drinks[1]).toHaveAccessibleName('Aviation');   // no glass: its initial is decoration
    expect(screen.getByRole('link', { name: 'Full menu →' })).toHaveAttribute('href', '/menus/3');
  });

  it('shows the first of a long menu, and links to the rest', async () => {
    const items = Array.from({ length: MAX_DRINKS + 3 }, (_, i) => drink(i + 1, `Drink ${i + 1}`));
    vi.mocked(api.fetchMenu).mockResolvedValue({ ...friday, items });
    renderAt('/', <HomePage />);
    expect(within(await current()).getAllByRole('listitem')).toHaveLength(MAX_DRINKS);
    expect(screen.getByRole('link', { name: '+ 3 more on the full menu' })).toHaveAttribute('href', '/menus/3');
  });

  it('on a phone, leaves out the counts and shows as many drinks as fit', async () => {
    asPhone();
    const items = Array.from({ length: MAX_DRINKS_PHONE + 1 }, (_, i) => drink(i + 1, `Drink ${i + 1}`));
    vi.mocked(api.fetchMenu).mockResolvedValue({ ...friday, items });
    renderAt('/', <HomePage />);
    expect(within(await current()).getAllByRole('listitem')).toHaveLength(MAX_DRINKS_PHONE);
    expect(screen.getByRole('link', { name: '+ 1 more on the full menu' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Categories/ })).not.toBeInTheDocument();
    expect(api.fetchRecipes).not.toHaveBeenCalled();
  });

  it('says so when the active menu has no drinks', async () => {
    vi.mocked(api.fetchMenu).mockResolvedValue({ ...friday, items: [] });
    renderAt('/', <HomePage />);
    expect(within(await current()).getByText('No drinks on it yet.')).toBeInTheDocument();
  });

  it('points to Menus when none is active, or to making the first one', async () => {
    vi.mocked(api.fetchMenus).mockResolvedValue([old]);
    const { unmount } = renderAt('/', <HomePage />);
    expect(await screen.findByRole('link', { name: 'Pick one in Menus' })).toHaveAttribute('href', '/menus');
    expect(api.fetchMenu).not.toHaveBeenCalled();
    unmount();
    vi.mocked(api.fetchMenus).mockResolvedValue([]);
    renderAt('/', <HomePage />);
    expect(await screen.findByRole('link', { name: 'Make your first menu' })).toHaveAttribute('href', '/menus/new');
  });

  it('still shows the counts when the menu fails to load', async () => {
    vi.mocked(api.fetchMenus).mockRejectedValue(new Error('offline'));
    renderAt('/', <HomePage />);
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load the current menu.");
    expect(await screen.findByRole('link', { name: /1\s*Recipes/ })).toHaveAttribute('href', '/recipes');
  });
});
