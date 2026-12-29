import { act, screen, waitFor, within } from '@testing-library/react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../App';
import * as api from '../../services/cocktailsApi';
import { user as host } from '../../test/fixtures';
import { asPhone } from '../../test/media';
import { renderAt } from '../../test/render';
import type { BuyListItem, Ingredient, IngredientCategory, Recipe, StockLevel } from '../../types/cocktails';
import CategoryManager from './CategoryManager';
import IngredientPanel from './IngredientPanel';
import IngredientsPage from './IngredientsPage';
import NewIngredientPanel from './NewIngredientPanel';
import { SCROLL_KEYS } from './ingredients';

vi.mock('../../services/cocktailsApi');

const bitters: IngredientCategory = { id: 1, name: 'Bitters', notes: null };
const liqueurs: IngredientCategory = { id: 2, name: 'Fruit Liqueurs', notes: 'Sweet ones' };
const simple = (c: IngredientCategory) => ({ id: c.id, name: c.name, notes: c.notes });

function ing(id: number, name: string, stock: StockLevel, category: IngredientCategory | null, used = 0): Ingredient {
  return { id, name, category: category && simple(category), is_generic: false, stock_level: stock, color: '', recipe_count: used };
}

const angostura = ing(1, 'Angostura Bitters', 75, bitters, 10);
const cointreau = ing(2, 'Cointreau', 25, liqueurs, 4);
const absinthe = ing(3, 'Absinthe', 0, null, 1);
const BAR = [angostura, cointreau, absinthe];
const onList: BuyListItem = { id: 50, ingredient: absinthe, notes: '', added_at: '2026-12-01T00:00:00Z' };

/** Shows where the router is, so a test can check what the address says. */
function Where() {
  const { pathname, search } = useLocation();
  return <output aria-label="address">{pathname + search}</output>;
}

const page = (
  <>
    <Routes>
      <Route path="/ingredients" element={<IngredientsPage />}>
        <Route path="new" element={<NewIngredientPanel />} />
        <Route path="categories" element={<CategoryManager />} />
        <Route path=":id" element={<IngredientPanel />} />
      </Route>
      <Route path="/recipes/:id" element={<p>Recipe page</p>} />
    </Routes>
    <Where />
  </>
);

const address = () => screen.getByRole('status', { name: 'address' }).textContent;
const list = () => screen.getByRole('region', { name: 'Ingredient list' });
const rowNames = () => within(list()).queryAllByRole('link').map(a => a.querySelector('.library-row-name')?.textContent).filter(Boolean);
const panel = (name = 'Ingredient') => screen.getByRole('region', { name });
const drawer = (name = 'Ingredient') => screen.getByRole('complementary', { name });
const bodyRows = () => within(screen.getByRole('table')).getAllByRole('row').slice(1);
const rowFor = (name: string) => bodyRows().find(r => within(r).queryByRole('rowheader', { name: new RegExp(name) }))!;

async function pick(u: ReturnType<typeof renderAt>['user'], combobox: HTMLElement, option: string) {
  await u.click(combobox);
  await u.click(screen.getByRole('option', { name: new RegExp(`^${option}`) }));
}

/** A promise the test settles by hand, to control the order responses arrive in. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (err: Error) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

beforeEach(() => {
  sessionStorage.clear();
  vi.mocked(api.fetchIngredients).mockResolvedValue(BAR);
  vi.mocked(api.fetchCategories).mockResolvedValue([bitters, liqueurs]);
  vi.mocked(api.fetchBuyList).mockResolvedValue([onList]);
  vi.mocked(api.fetchIngredientRecipes).mockResolvedValue([]);
  vi.mocked(api.updateIngredient).mockImplementation(async (id, change) => {
    const before = BAR.find(i => i.id === id)!;
    const category = change.category_id === undefined ? before.category
      : [bitters, liqueurs].map(simple).find(c => c.id === change.category_id) ?? null;
    return { ...before, ...change, category } as Ingredient;
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the ingredients list', () => {
  it('lists the bar A–Z under letters, with how much is left and what to buy', async () => {
    renderAt('/ingredients', page);
    expect(await screen.findByText('3 ingredients')).toBeInTheDocument();
    expect(rowNames()).toEqual(['Absinthe', 'Angostura Bitters', 'Cointreau']);
    expect(screen.getByRole('heading', { level: 2, name: 'A' })).toBeInTheDocument();
    const absintheRow = within(list()).getByRole('link', { name: /Absinthe/ });
    expect(absintheRow).toHaveTextContent('No category · In 1 recipe');
    expect(absintheRow).toHaveTextContent('Out');
    expect(absintheRow).toHaveTextContent('To buy');
    expect(within(list()).getByRole('link', { name: /Angostura/ })).toHaveTextContent('Most');
    expect(screen.getByRole('heading', { name: 'Pick an ingredient' })).toBeInTheDocument();
  });

  it('searches names and categories, and keeps the search on the links it opens', async () => {
    const { user } = renderAt('/ingredients', page);
    await user.type(await screen.findByRole('searchbox', { name: 'Search ingredients' }), 'liqueur');
    expect(rowNames()).toEqual(['Cointreau']);
    expect(screen.getByText('Showing 1 of 3')).toBeInTheDocument();
    expect(within(list()).getByRole('link', { name: /Cointreau/ })).toHaveAttribute('href', '/ingredients/2?q=liqueur');
  });

  it('filters to running low, the buy list, no category, or one category, and clears', async () => {
    const { user } = renderAt('/ingredients', page);
    await user.click(await screen.findByRole('button', { name: 'Running low 2' }));
    expect(rowNames()).toEqual(['Absinthe', 'Cointreau']);
    await user.click(screen.getByRole('button', { name: 'Running low 2' }));
    await user.click(screen.getByRole('button', { name: 'On buy list 1' }));
    expect(rowNames()).toEqual(['Absinthe']);
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    await user.click(screen.getByRole('button', { name: 'No category 1' }));
    expect(rowNames()).toEqual(['Absinthe']);
    await pick(user, screen.getByRole('combobox', { name: 'Filter by category' }), 'Fruit Liqueurs');
    expect(rowNames()).toEqual(['Cointreau']);
    expect(address()).toBe('/ingredients?cat=2');
  });

  it('says so when nothing matches, and clears from there', async () => {
    const { user } = renderAt('/ingredients?q=zzz', page);
    expect(await screen.findByText('Nothing matches.')).toBeInTheDocument();
    await user.click(within(list()).getByRole('button', { name: 'Clear filters' }));
    expect(rowNames()).toHaveLength(3);
  });

  it('offers to try again when the bar fails to load', async () => {
    vi.mocked(api.fetchIngredients).mockRejectedValueOnce(new Error('The server is down'));
    const { user } = renderAt('/ingredients', page);
    expect(await screen.findByRole('alert')).toHaveTextContent('The server is down');
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('3 ingredients')).toBeInTheDocument();
  });
});

describe('an open ingredient', () => {
  it('opens beside the list, with the recipes that use it', async () => {
    vi.mocked(api.fetchIngredientRecipes).mockResolvedValue([{ id: 8, name: 'Sazerac' } as Recipe]);
    const { user } = renderAt('/ingredients', page);
    await user.click(await within(list()).findByRole('link', { name: /Angostura/ }));
    expect(within(panel()).getByRole('heading', { name: 'Angostura Bitters' })).toBeInTheDocument();
    expect(within(panel()).getByText('In 10 recipes')).toBeInTheDocument();
    expect(await within(panel()).findByRole('link', { name: 'Sazerac' })).toHaveAttribute('href', '/recipes/8');
    expect(within(list()).getByRole('link', { name: /Angostura/ })).toHaveAttribute('aria-current', 'page');
    expect(rowNames()).toHaveLength(3);
  });

  it('changes how much is left at once, in the list too, and saves it', async () => {
    const { user } = renderAt('/ingredients/1', page);
    await user.click(await within(panel()).findByRole('radio', { name: 'Low' }));
    expect(api.updateIngredient).toHaveBeenCalledWith(1, { stock_level: 25 });
    expect(within(list()).getByRole('link', { name: /Angostura/ })).toHaveTextContent('Low');
    expect(screen.getByRole('button', { name: 'Running low 3' })).toBeInTheDocument();
  });

  it('puts the level back and says why when the save fails', async () => {
    vi.mocked(api.updateIngredient).mockRejectedValueOnce(new Error('Not saved: offline'));
    const { user } = renderAt('/ingredients/1', page);
    await user.click(await within(panel()).findByRole('radio', { name: 'Out' }));
    expect(await within(panel()).findByRole('alert')).toHaveTextContent('Not saved: offline');
    expect(within(panel()).getByRole('radio', { name: 'Most' })).toBeChecked();
  });

  it("keeps the newest level when an older save answers last", async () => {
    const slow = deferred<Ingredient>();
    vi.mocked(api.updateIngredient)
      .mockReturnValueOnce(slow.promise)
      .mockResolvedValueOnce({ ...angostura, stock_level: 100 });
    const { user } = renderAt('/ingredients/1', page);
    await user.click(await within(panel()).findByRole('radio', { name: 'Low' }));
    await user.click(within(panel()).getByRole('radio', { name: 'Full' }));
    await act(async () => slow.resolve({ ...angostura, stock_level: 25 }));
    expect(within(panel()).getByRole('radio', { name: 'Full' })).toBeChecked();
  });

  it('moves it to another category', async () => {
    const { user } = renderAt('/ingredients/3', page);
    // The list's filter has its own name, so the two pickers on screen can be told apart.
    expect(await screen.findAllByRole('combobox', { name: 'Category' })).toHaveLength(1);
    await pick(user, await within(panel()).findByRole('combobox', { name: 'Category' }), 'Bitters');
    expect(api.updateIngredient).toHaveBeenCalledWith(3, { category_id: 1 });
    expect(within(list()).getByRole('link', { name: /Absinthe/ })).toHaveTextContent('Bitters');
  });

  it('takes a color chosen for it, and goes back to the guess', async () => {
    const { user } = renderAt('/ingredients/1', page);
    const colors = within(await within(panel()).findByRole('radiogroup', { name: 'Color of Angostura Bitters' }));
    expect(colors.getByRole('radio', { name: 'Auto' })).toBeChecked();
    expect(within(panel()).getByText(/Auto goes by its name and category: whiskey/)).toBeInTheDocument();

    await user.click(colors.getByRole('radio', { name: 'Red' }));
    expect(api.updateIngredient).toHaveBeenCalledWith(1, { color: 'red' });
    expect(colors.getByRole('radio', { name: 'Red' })).toBeChecked();

    await user.click(colors.getByRole('radio', { name: 'Auto' }));
    expect(api.updateIngredient).toHaveBeenLastCalledWith(1, { color: '' });
    expect(colors.getByRole('radio', { name: 'Auto' })).toBeChecked();
  });

  it('puts the color back and says why when the save fails', async () => {
    vi.mocked(api.updateIngredient).mockRejectedValue(new Error('No connection'));
    const { user } = renderAt('/ingredients/1', page);
    await user.click(await within(panel()).findByRole('radio', { name: 'Red' }));
    expect(await within(panel()).findByRole('alert')).toHaveTextContent('No connection');
    expect(within(panel()).getByRole('radio', { name: 'Auto' })).toBeChecked();
  });

  it('renames it, and Escape gives up a rename', async () => {
    const { user } = renderAt('/ingredients/2', page);
    await user.click(await within(panel()).findByRole('button', { name: 'Rename' }));
    const box = within(panel()).getByRole('textbox', { name: 'Name' });
    await user.clear(box);
    await user.type(box, 'Triple sec{Escape}');
    expect(within(panel()).getByRole('heading', { name: 'Cointreau' })).toBeInTheDocument();
    expect(api.updateIngredient).not.toHaveBeenCalled();

    await user.click(within(panel()).getByRole('button', { name: 'Rename' }));
    await user.clear(within(panel()).getByRole('textbox', { name: 'Name' }));
    await user.type(within(panel()).getByRole('textbox', { name: 'Name' }), 'Triple sec{Enter}');
    expect(api.updateIngredient).toHaveBeenCalledWith(2, { name: 'Triple sec' });
    expect(await within(panel()).findByRole('heading', { name: 'Triple sec' })).toBeInTheDocument();
  });

  it('adds it to the buy list, and "Bought it" takes it off and fills it up', async () => {
    vi.mocked(api.addToBuyList).mockResolvedValue({ ...onList, id: 51, ingredient: cointreau });
    vi.mocked(api.removeBuyListItem).mockResolvedValue();
    const { user } = renderAt('/ingredients/2', page);
    await user.click(await within(panel()).findByRole('button', { name: '+ Add to buy list' }));
    expect(api.addToBuyList).toHaveBeenCalledWith(2);
    await user.click(await within(panel()).findByRole('button', { name: 'Bought it' }));
    expect(api.removeBuyListItem).toHaveBeenCalledWith(51);
    expect(api.updateIngredient).toHaveBeenCalledWith(2, { stock_level: 100 });
    expect(await within(panel()).findByRole('button', { name: '+ Add to buy list' })).toBeInTheDocument();
    expect(within(panel()).getByRole('radio', { name: 'Full' })).toBeChecked();
  });

  it('deletes it after asking, saying which recipes lose it, and goes back to the list', async () => {
    vi.mocked(api.deleteIngredient).mockResolvedValue();
    const { user } = renderAt('/ingredients/2?q=co', page);
    await user.click(await within(panel()).findByRole('button', { name: 'Delete ingredient' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete Cointreau?' });
    expect(dialog).toHaveTextContent("It's in 4 recipes.");
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(api.deleteIngredient).toHaveBeenCalledWith(2);
    await waitFor(() => expect(address()).toBe('/ingredients?q=co'));
    await user.clear(screen.getByRole('searchbox', { name: 'Search ingredients' }));
    expect(rowNames()).toEqual(['Absinthe', 'Angostura Bitters']);
  });

  it('says so when the ingredient isn\'t in the bar', async () => {
    renderAt('/ingredients/99', page);
    expect(await within(panel()).findByRole('alert')).toHaveTextContent("isn't in your bar");
  });
});

describe('the table', () => {
  it('switches views from the address, keeping the filters', async () => {
    const { user } = renderAt('/ingredients?q=a', page);
    await user.click(await screen.findByRole('button', { name: 'Table' }));
    expect(address()).toBe('/ingredients?view=table&q=a');
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Table' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('changes a category or a level right in the row', async () => {
    const { user } = renderAt('/ingredients?view=table', page);
    await screen.findByRole('table');
    await pick(user, within(rowFor('Absinthe')).getByRole('combobox', { name: 'Category for Absinthe' }), 'Bitters');
    expect(api.updateIngredient).toHaveBeenCalledWith(3, { category_id: 1 });
    await user.click(within(rowFor('Cointreau')).getByRole('radio', { name: 'Full' }));
    expect(api.updateIngredient).toHaveBeenCalledWith(2, { stock_level: 100 });
  });

  it('sorts by a column, and again the other way', async () => {
    const { user } = renderAt('/ingredients?view=table', page);
    await screen.findByRole('table');
    await user.click(screen.getByRole('button', { name: /How much is left/ }));
    expect(bodyRows().map(r => within(r).getByRole('rowheader').textContent)).toEqual(['Absinthe', 'Cointreau', 'Angostura Bitters']);
    expect(screen.getByRole('columnheader', { name: /How much is left/ })).toHaveAttribute('aria-sort', 'ascending');
    await user.click(screen.getByRole('button', { name: /How much is left/ }));
    expect(address()).toBe('/ingredients?view=table&sort=-stock');
    expect(within(bodyRows()[0]).getByRole('rowheader')).toHaveTextContent('Angostura Bitters');
  });

  it('puts ticked rows in a category together, then unticks them', async () => {
    const { user } = renderAt('/ingredients?view=table', page);
    await screen.findByRole('table');
    await user.click(screen.getByRole('checkbox', { name: 'Tick Absinthe' }));
    await user.click(screen.getByRole('checkbox', { name: 'Tick Cointreau' }));
    const bar = screen.getByRole('group', { name: 'Change the ticked ingredients' });
    expect(bar).toHaveTextContent('2 ticked');
    await pick(user, within(bar).getByRole('combobox', { name: 'Set category' }), 'Bitters');
    expect(api.updateIngredient).toHaveBeenCalledWith(3, { category_id: 1 });
    expect(api.updateIngredient).toHaveBeenCalledWith(2, { category_id: 1 });
    expect(await screen.findByText('Moved 2 ingredients to Bitters.')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Change the ticked ingredients' })).not.toBeInTheDocument();
  });

  it('keeps the rows that failed ticked, and names them', async () => {
    vi.mocked(api.updateIngredient).mockImplementation(async (id, change) => {
      if (id === 2) throw new Error('offline');
      return { ...BAR.find(i => i.id === id)!, ...change } as Ingredient;
    });
    const { user } = renderAt('/ingredients?view=table', page);
    await screen.findByRole('table');
    await user.click(screen.getByRole('checkbox', { name: 'Tick all shown' }));
    await pick(user, screen.getByRole('combobox', { name: 'Set stock' }), 'Half');
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't change Cointreau: offline");
    expect(screen.getByRole('checkbox', { name: 'Tick Cointreau' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Tick Absinthe' })).not.toBeChecked();
  });

  it('only acts on ticked rows that are still shown', async () => {
    vi.mocked(api.addToBuyList).mockResolvedValue({ ...onList, id: 52, ingredient: angostura });
    const { user } = renderAt('/ingredients?view=table', page);
    await screen.findByRole('table');
    await user.click(screen.getByRole('checkbox', { name: 'Tick all shown' }));
    await user.type(screen.getByRole('searchbox', { name: 'Search ingredients' }), 'angostura');
    const bar = screen.getByRole('group', { name: 'Change the ticked ingredients' });
    expect(bar).toHaveTextContent('1 ticked');
    await user.click(within(bar).getByRole('button', { name: 'Add to buy list' }));
    expect(api.addToBuyList).toHaveBeenCalledTimes(1);
    expect(api.addToBuyList).toHaveBeenCalledWith(1);
  });

  it('opens an ingredient in a drawer over the table, and Escape closes it', async () => {
    const { user } = renderAt('/ingredients?view=table', page);
    await screen.findByRole('table');
    await user.click(within(rowFor('Cointreau')).getByRole('link', { name: 'Cointreau' }));
    expect(within(drawer()).getByRole('heading', { name: 'Cointreau' })).toBeInTheDocument();
    expect(address()).toBe('/ingredients/2?view=table');
    await user.click(within(drawer()).getByRole('radio', { name: 'Half' }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
    expect(address()).toBe('/ingredients?view=table');
  });

  it('moves focus into the drawer, closes on Escape from anywhere, and gives focus back to the row', async () => {
    const { user } = renderAt('/ingredients?view=table', page);
    await screen.findByRole('table');
    const link = within(rowFor('Absinthe')).getByRole('link', { name: 'Absinthe' });
    await user.click(link);
    expect(drawer()).toContainElement(document.activeElement as HTMLElement);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
    expect(within(rowFor('Absinthe')).getByRole('link', { name: 'Absinthe' })).toHaveFocus();
  });

  it('cancels a delete with Escape without closing the drawer', async () => {
    const { user } = renderAt('/ingredients/2?view=table', page);
    await user.click(await within(drawer()).findByRole('button', { name: 'Delete ingredient' }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(drawer()).toBeInTheDocument();
  });
});

describe('the shelves', () => {
  const shelf = (name: string) => screen.getByRole('group', { name });
  const onShelf = (name: string) => within(shelf(name)).queryAllByRole('link').map(a => a.textContent);

  it('puts each ingredient on its category\'s shelf, the loose ones first', async () => {
    const amari = { id: 3, name: 'Amari', notes: null };
    vi.mocked(api.fetchCategories).mockResolvedValue([liqueurs, bitters, amari]);
    const { user } = renderAt('/ingredients', page);
    await user.click(await screen.findByRole('button', { name: 'Shelves' }));
    expect(address()).toBe('/ingredients?view=shelves');
    expect(screen.getAllByRole('heading', { level: 2 }).map(h => h.textContent))
      .toEqual(['Not on a shelf yet 1', 'Amari 0', 'Bitters 1', 'Fruit Liqueurs 1']);
    expect(onShelf('Not on a shelf yet 1')).toEqual(['Absinthe']);
    expect(shelf('Not on a shelf yet 1')).toHaveTextContent('Out');
    expect(shelf('Not on a shelf yet 1')).toHaveTextContent('To buy');
    expect(shelf('Bitters 1')).toHaveTextContent('Most');
    expect(shelf('Amari 0')).toHaveTextContent('Nothing here yet');
  });

  it('leaves empty shelves out of a search, and says when nothing matches', async () => {
    const { user } = renderAt('/ingredients?view=shelves&q=coin', page);
    expect((await screen.findAllByRole('heading', { level: 2 })).map(h => h.textContent)).toEqual(['Fruit Liqueurs 1']);
    await user.type(screen.getByRole('searchbox', { name: 'Search ingredients' }), 'zzz');
    expect(screen.getByText('Nothing matches.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getAllByRole('checkbox')).toHaveLength(3);
  });

  it('moves the ticked bottles to another shelf', async () => {
    const { user } = renderAt('/ingredients?view=shelves', page);
    await user.click(await screen.findByRole('checkbox', { name: 'Tick Absinthe' }));
    await user.click(screen.getByRole('checkbox', { name: 'Tick Cointreau' }));
    await pick(user, screen.getByRole('combobox', { name: 'Move to shelf' }), 'Bitters');
    expect(api.updateIngredient).toHaveBeenCalledWith(3, { category_id: 1 });
    expect(api.updateIngredient).toHaveBeenCalledWith(2, { category_id: 1 });
    expect(await screen.findByText('Moved 2 ingredients to Bitters.')).toBeInTheDocument();
    expect(onShelf('Bitters 3')).toEqual(['Absinthe', 'Angostura Bitters', 'Cointreau']);
    expect(screen.queryByRole('group', { name: 'Change the ticked ingredients' })).not.toBeInTheDocument();
  });

  it('puts a bottle back, still ticked, when its move fails, until the reason is dismissed', async () => {
    vi.mocked(api.updateIngredient).mockRejectedValue(new Error('offline'));
    const { user } = renderAt('/ingredients?view=shelves', page);
    await user.click(await screen.findByRole('checkbox', { name: 'Tick Cointreau' }));
    await pick(user, screen.getByRole('combobox', { name: 'Move to shelf' }), 'Bitters');
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't change Cointreau: offline");
    expect(onShelf('Fruit Liqueurs 1')).toEqual(['Cointreau']);
    expect(screen.getByRole('checkbox', { name: 'Tick Cointreau' })).toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('opens a bottle in a drawer, keeping the ticks, which the table shares', async () => {
    const { user } = renderAt('/ingredients?view=shelves', page);
    await user.click(await screen.findByRole('checkbox', { name: 'Tick Absinthe' }));
    await user.click(screen.getByRole('link', { name: 'Cointreau' }));
    expect(within(drawer()).getByRole('heading', { name: 'Cointreau' })).toBeInTheDocument();
    expect(address()).toBe('/ingredients/2?view=shelves');
    await user.keyboard('{Escape}');
    expect(address()).toBe('/ingredients?view=shelves');
    expect(screen.getByRole('checkbox', { name: 'Tick Absinthe' })).toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Table' }));
    expect(screen.getByRole('checkbox', { name: 'Tick Absinthe' })).toBeChecked();
  });
});

describe('on a phone', () => {
  it('has no table, and an open ingredient has its own way back', async () => {
    asPhone();
    const { user } = renderAt('/ingredients?view=table&q=co', page);
    expect(await screen.findByText('Showing 1 of 3')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    const views = within(screen.getByRole('group', { name: 'View' })).getAllByRole('button');
    expect(views.map(b => b.textContent)).toEqual(['List', 'Shelves']);
    await user.click(within(list()).getByRole('link', { name: /Cointreau/ }));
    expect(screen.queryByRole('region', { name: 'Ingredient list' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: '‹ Ingredients' }));
    expect(address()).toBe('/ingredients?view=table&q=co');
  });

  it('has the shelves, and keeps the ticks while an ingredient is open', async () => {
    asPhone();
    const { user } = renderAt('/ingredients?view=shelves', page);
    await user.click(await screen.findByRole('checkbox', { name: 'Tick Absinthe' }));
    await user.click(screen.getByRole('link', { name: 'Cointreau' }));
    expect(within(panel()).getByRole('heading', { name: 'Cointreau' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Bitters 1' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: '‹ Ingredients' }));
    expect(address()).toBe('/ingredients?view=shelves');
    expect(screen.getByRole('checkbox', { name: 'Tick Absinthe' })).toBeChecked();
  });

  it('remembers where the shelves were scrolled before any of the page is taken away', async () => {
    asPhone();
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    // As in a browser: once the head is gone, everything below it has moved up.
    const scrollY = vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => (screen.queryByRole('searchbox') ? 640 : 362));
    const { user } = renderAt('/ingredients?view=shelves', page);
    await user.click(await screen.findByRole('link', { name: 'Cointreau' }));
    expect(sessionStorage.getItem(SCROLL_KEYS.shelves)).toBe('640');
    scrollY.mockRestore();
  });

  it('comes back to where the list was scrolled', async () => {
    asPhone();
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    sessionStorage.setItem(SCROLL_KEYS.list, '640');
    const { user } = renderAt('/ingredients/2', page);
    await user.click(await screen.findByRole('link', { name: '‹ Ingredients' }));
    await screen.findByText('3 ingredients');
    expect(scrollTo).toHaveBeenLastCalledWith(0, 640);
  });
});

describe('adding an ingredient', () => {
  it('adds it in the category the list shows, then opens it', async () => {
    const created = ing(9, 'Suze', 50, liqueurs);
    vi.mocked(api.createIngredient).mockResolvedValue({ ...created, recipe_count: undefined });
    const { user } = renderAt('/ingredients?cat=2', page);
    await user.click(await screen.findByRole('link', { name: '+ Add ingredient' }));
    expect(within(panel('New ingredient')).getByRole('combobox', { name: 'Category' })).toHaveTextContent('Fruit Liqueurs');
    await user.type(within(panel('New ingredient')).getByRole('textbox', { name: 'Name' }), 'Suze');
    await user.click(within(panel('New ingredient')).getByRole('radio', { name: 'Half' }));
    await user.click(within(panel('New ingredient')).getByRole('button', { name: 'Add ingredient' }));
    expect(api.createIngredient).toHaveBeenCalledWith('Suze', { category_id: 2, stock_level: 50 });
    await waitFor(() => expect(address()).toBe('/ingredients/9?cat=2'));
    expect(await within(panel()).findByText('Not in a recipe yet')).toBeInTheDocument();
    expect(rowNames()).toEqual(['Cointreau', 'Suze']);
  });

  it('says why the server refused it', async () => {
    vi.mocked(api.createIngredient).mockRejectedValue(new Error('ingredient with this name already exists.'));
    const { user } = renderAt('/ingredients/new', page);
    await user.type(await within(panel('New ingredient')).findByRole('textbox', { name: 'Name' }), 'Cointreau{Enter}');
    expect(await within(panel('New ingredient')).findByRole('alert')).toHaveTextContent('already exists');
  });
});

describe('managing categories', () => {
  it('adds a category, with an "any" ingredient if asked, and shows it', async () => {
    const amari = { id: 3, name: 'Amari', notes: null };
    vi.mocked(api.createCategory).mockResolvedValue(amari);
    const { user } = renderAt('/ingredients/categories', page);
    const manager = await screen.findByRole('region', { name: 'Categories' });
    await user.type(within(manager).getByRole('textbox', { name: 'New category' }), 'Amari');
    expect(within(manager).getByRole('checkbox')).toHaveAccessibleName(/Also add “Amari” as an ingredient/);
    await user.click(within(manager).getByRole('checkbox'));
    vi.mocked(api.fetchCategories).mockResolvedValue([bitters, liqueurs, amari]);
    await user.click(within(manager).getByRole('button', { name: 'Add' }));
    expect(api.createCategory).toHaveBeenCalledWith({ name: 'Amari', notes: '' }, false);
    expect(await within(manager).findByText('Amari')).toBeInTheDocument();
    expect(within(manager).getByRole('textbox', { name: 'New category' })).toHaveValue('');
  });

  it('counts what is in each, and "Show" filters the list to it', async () => {
    const { user } = renderAt('/ingredients/categories?q=x', page);
    const manager = await screen.findByRole('region', { name: 'Categories' });
    expect(within(manager).getByRole('heading', { name: 'Categories 2' })).toBeInTheDocument();
    expect(within(manager).getByText('1 ingredient · Sweet ones', { exact: false })).toBeInTheDocument();
    await user.click(within(manager).getByRole('link', { name: 'Show Fruit Liqueurs' }));
    expect(address()).toBe('/ingredients?q=x&cat=2');
  });

  it('renames one with its notes', async () => {
    vi.mocked(api.updateCategory).mockResolvedValue({ ...bitters, name: 'Cocktail Bitters' });
    const { user } = renderAt('/ingredients/categories', page);
    const manager = await screen.findByRole('region', { name: 'Categories' });
    await user.click(within(manager).getByRole('button', { name: 'Rename Fruit Liqueurs' }));
    expect(within(manager).getByRole('textbox', { name: 'Notes' })).toHaveValue('Sweet ones');
    const name = within(manager).getByRole('textbox', { name: 'Name' });
    await user.clear(name);
    await user.type(name, 'Fruit{Enter}');
    expect(api.updateCategory).toHaveBeenCalledWith(2, { name: 'Fruit', notes: 'Sweet ones' });
    await waitFor(() => expect(api.fetchIngredients).toHaveBeenCalledTimes(2));
  });

  it('deletes one after saying its ingredients stay, and stops filtering by it', async () => {
    vi.mocked(api.deleteCategory).mockResolvedValue();
    const { user } = renderAt('/ingredients/categories?cat=2&q=c', page);
    const manager = await screen.findByRole('region', { name: 'Categories' });
    await user.click(within(manager).getByRole('button', { name: 'Delete Fruit Liqueurs' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete Fruit Liqueurs?' });
    expect(dialog).toHaveTextContent('Its 1 ingredient stays in your bar, with no category.');
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(api.deleteCategory).toHaveBeenCalledWith(2);
    await waitFor(() => expect(address()).toBe('/ingredients/categories?q=c'));
  });

  it('is where the old Categories page now leads, and the nav no longer lists it', async () => {
    vi.mocked(api.fetchSession).mockResolvedValue(host);
    vi.mocked(api.fetchOrders).mockResolvedValue([]);
    renderAt('/categories', <App />);
    expect(await screen.findByRole('region', { name: 'Categories' })).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(within(nav).queryByRole('link', { name: 'Categories' })).not.toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Ingredients' })).toHaveAttribute('aria-current', 'page');
  });
});
