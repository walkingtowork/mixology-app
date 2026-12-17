// How list and detail pages load, reload and recover. These pages fetch inside an effect
// that ignores a response once it is out of date, and they reload by asking the effect to
// run again rather than by fetching from a click handler.
import { act, screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../services/cocktailsApi';
import App from '../App';
import { negroni, user as host } from '../test/fixtures';
import { renderAt } from '../test/render';
import type { Ingredient, IngredientCategory, MenuStats as MenuStatsData, Recipe } from '../types/cocktails';
import CategoryList from './CategoryList';
import MenuStats from './menus/MenuStats';
import OrdersPage from './orders/OrdersPage';
import RecipeList from './RecipeList';

vi.mock('../services/cocktailsApi');

/** A promise the test settles by hand, to control the order responses arrive in. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => { resolve = r; });
  return { promise, resolve };
}

const gin = { id: 1, name: 'Gin', notes: 'Juniper first', ingredients: [], generic_ingredient: null } as IngredientCategory;
const daiquiri = { ...negroni, id: 8, name: 'Daiquiri' } as Recipe;
const ingredients = [
  { id: 11, name: 'Campari' },
  { id: 12, name: 'White rum' },
] as Ingredient[];

function stats(overrides: Partial<MenuStatsData> = {}): MenuStatsData {
  return {
    menu_id: 3,
    menu_name: 'Friday Night',
    total_orders: 0,
    unique_guests: 0,
    first_order_at: null,
    last_order_at: null,
    drinks: [],
    guests: [],
    ...overrides,
  };
}

describe('categories', () => {
  beforeEach(() => {
    vi.mocked(api.fetchCategories).mockResolvedValue([gin]);
  });

  it('recovers when Retry succeeds after a failed load', async () => {
    vi.mocked(api.fetchCategories)
      .mockRejectedValueOnce(new Error('The server is down'))
      .mockResolvedValueOnce([gin]);
    const { user } = renderAt('/categories', <CategoryList />);

    expect(await screen.findByText('The server is down')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByText('Gin')).toBeInTheDocument();
    expect(screen.queryByText('The server is down')).not.toBeInTheDocument();
  });

  it('opens the edit form with the category filled in', async () => {
    const { user } = renderAt('/categories', <CategoryList />);

    await user.click(await screen.findByRole('button', { name: 'Edit' }));

    expect(screen.getByLabelText(/Name/)).toHaveValue('Gin');
    expect(screen.getByLabelText('Notes')).toHaveValue('Juniper first');
  });

  it('opens an empty form for a new category', async () => {
    const { user } = renderAt('/categories', <CategoryList />);

    await user.click(await screen.findByRole('button', { name: '+ New Category' }));

    expect(screen.getByLabelText(/Name/)).toHaveValue('');
  });
});

describe('recipes', () => {
  beforeEach(() => {
    vi.mocked(api.fetchIngredients).mockResolvedValue(ingredients);
    vi.mocked(api.fetchCategories).mockResolvedValue([]);
    vi.mocked(api.fetchRecipes).mockResolvedValue([negroni, daiquiri]);
  });

  it('shows the recipes for the chosen ingredient', async () => {
    const { user } = renderAt('/recipes', <RecipeList />);
    expect(await screen.findByText('2 recipes')).toBeInTheDocument();

    vi.mocked(api.fetchRecipes).mockResolvedValue([negroni]);
    await user.selectOptions(screen.getByLabelText('Ingredient'), 'Campari');

    expect(await screen.findByText('1 recipe')).toBeInTheDocument();
    expect(api.fetchRecipes).toHaveBeenLastCalledWith(11, undefined);
  });

  it('keeps the latest filter when an earlier answer arrives after it', async () => {
    const { user } = renderAt('/recipes', <RecipeList />);
    expect(await screen.findByText('2 recipes')).toBeInTheDocument();

    const forCampari = deferred<Recipe[]>();
    const forRum = deferred<Recipe[]>();
    vi.mocked(api.fetchRecipes)
      .mockReturnValueOnce(forCampari.promise)
      .mockReturnValueOnce(forRum.promise);
    await user.selectOptions(screen.getByLabelText('Ingredient'), 'Campari');
    expect(screen.getByText('Loading recipes…')).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Ingredient'), 'White rum');

    forRum.resolve([daiquiri]);
    expect(await screen.findByText('Daiquiri')).toBeInTheDocument();
    // Let the late answer, and anything it would set, finish before looking.
    await act(async () => { forCampari.resolve([negroni]); });

    expect(screen.getByText('1 recipe')).toBeInTheDocument();
    expect(screen.queryByText('Negroni')).not.toBeInTheDocument();
  });

  it('says why the recipes could not be loaded', async () => {
    vi.mocked(api.fetchRecipes).mockRejectedValue(new Error('Failed to fetch recipes: 500'));
    renderAt('/recipes', <RecipeList />);

    expect(await screen.findByText('Error: Failed to fetch recipes: 500')).toBeInTheDocument();
  });
});

describe('orders', () => {
  beforeEach(() => {
    vi.mocked(api.fetchOrders).mockResolvedValue([]);
  });

  it('asks for every order of the day once history is shown, and only open ones again after', async () => {
    const { user } = renderAt('/orders', <OrdersPage />);
    expect(await screen.findByText('No orders today.')).toBeInTheDocument();
    expect(api.fetchOrders).toHaveBeenLastCalledWith({ today: true, fulfilled: false });

    await user.click(screen.getByRole('button', { name: 'Show history' }));
    expect(await screen.findByRole('button', { name: 'Hide history' })).toBeInTheDocument();
    expect(api.fetchOrders).toHaveBeenLastCalledWith({ today: true });

    await user.click(screen.getByRole('button', { name: 'Hide history' }));
    await screen.findByRole('button', { name: 'Show history' });
    expect(api.fetchOrders).toHaveBeenLastCalledWith({ today: true, fulfilled: false });
  });

  it('fetches again on Refresh', async () => {
    const { user } = renderAt('/orders', <OrdersPage />);
    await screen.findByText('No orders today.');

    await user.click(screen.getByRole('button', { name: '↻ Refresh' }));

    expect(await screen.findByText('No orders today.')).toBeInTheDocument();
    expect(api.fetchOrders).toHaveBeenCalledTimes(2);
  });
});

describe('menu stats', () => {
  function renderStats() {
    return renderAt('/menus/3/stats', (
      <Routes><Route path="/menus/:id/stats" element={<MenuStats />} /></Routes>
    ));
  }

  it('refreshes in place, with the button disabled until the new numbers arrive', async () => {
    vi.mocked(api.fetchMenuStats).mockResolvedValueOnce(stats());
    const { user } = renderStats();
    expect(await screen.findByText('This menu has no drinks yet.')).toBeInTheDocument();

    const next = deferred<MenuStatsData>();
    vi.mocked(api.fetchMenuStats).mockReturnValueOnce(next.promise);
    await user.click(screen.getByRole('button', { name: '↻ Refresh' }));

    expect(screen.getByRole('button', { name: '↻ Refresh' })).toBeDisabled();
    expect(screen.getByText('This menu has no drinks yet.')).toBeInTheDocument();

    next.resolve(stats({ drinks: [{ recipe_id: 7, name: 'Negroni', count: 0, on_menu: true }] }));
    expect(await screen.findByText('No orders yet.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '↻ Refresh' })).toBeEnabled();
    expect(api.fetchMenuStats).toHaveBeenLastCalledWith(3);
  });
});

describe('a recipe', () => {
  beforeEach(() => {
    vi.mocked(api.fetchSession).mockResolvedValue(host);
    vi.mocked(api.fetchOrders).mockResolvedValue([]);
  });

  it('opens from its address', async () => {
    vi.mocked(api.fetchRecipe).mockResolvedValue(negroni);
    renderAt('/recipes/7', <App />);

    expect(await screen.findByRole('heading', { name: 'Negroni' })).toBeInTheDocument();
    expect(api.fetchRecipe).toHaveBeenCalledWith(7);
  });

  it('says so when the recipe does not exist', async () => {
    vi.mocked(api.fetchRecipe).mockRejectedValue(new Error('Recipe with ID 99 not found'));
    renderAt('/recipes/99', <App />);

    expect(await screen.findByText('Recipe with ID 99 not found')).toBeInTheDocument();
  });
});
