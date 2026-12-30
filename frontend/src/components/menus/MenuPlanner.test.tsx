import { screen, waitFor, within } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../../services/cocktailsApi';
import { menu, negroni } from '../../test/fixtures';
import { asPhone } from '../../test/media';
import { renderAt } from '../../test/render';
import type { Ingredient, LibraryRecipe } from '../../types/cocktails';
import MenuList from './MenuList';
import MenuPlanner from './MenuPlanner';

vi.mock('../../services/cocktailsApi');

const ingredient = (id: number, name: string, stock_level: number) =>
  ({ id, name, category: null, is_generic: false, stock_level, color: '' }) as Ingredient;
const gin = ingredient(1, 'Gin', 75);
const yuzu = ingredient(2, 'Yuzu', 0);
const recipe = (id: number, name: string, ...ings: Ingredient[]) => ({
  id, name, description: null, notes: null, garnish: null, garnish_art: '', glass: null, color: '', source_url: null, menus: [],
  ingredients: ings.map(i => ({ id: id * 10 + i.id, ingredient: i, amount: 1.5, unit: 'oz' })),
}) as LibraryRecipe;
const martini = recipe(20, 'Martini', gin);
const sour = recipe(21, 'Yuzu Sour', gin, yuzu);
const itemOf = (id: number, r: LibraryRecipe) => ({ id, recipe: r, order: id });

function renderPlanner() {
  return renderAt('/menus/3', (
    <Routes>
      <Route path="/menus" element={<MenuList />} />
      <Route path="/menus/:id" element={<MenuPlanner />} />
    </Routes>
  ));
}
const drinks = () => screen.findByRole('list', { name: 'Drinks on this menu' });

beforeEach(() => {
  vi.mocked(api.fetchMenu).mockResolvedValue(menu());
  vi.mocked(api.fetchMenus).mockResolvedValue([menu()]);
  vi.mocked(api.fetchRecipes).mockResolvedValue([negroni, sour, martini]);
  vi.mocked(api.fetchIngredients).mockResolvedValue([gin, yuzu]);
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('adding drinks', () => {
  it('offers what can be made now, and the rest on request', async () => {
    const { user } = renderPlanner();
    const pool = await screen.findByRole('list', { name: 'Your recipes' });
    expect(within(pool).getByRole('button', { name: 'Add Martini' })).toBeInTheDocument();
    expect(within(pool).queryByText('Yuzu Sour')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: "+ 1 more you're missing something for" }));
    expect(screen.getByRole('button', { name: 'Add Yuzu Sour' })).toBeInTheDocument();
  });

  it('adds a drink and marks it in the list', async () => {
    vi.mocked(api.addMenuItem).mockResolvedValue(menu({ items: [...menu().items, itemOf(2, martini)] }));
    const { user } = renderPlanner();
    await user.click(await screen.findByRole('button', { name: 'Add Martini' }));
    expect(api.addMenuItem).toHaveBeenCalledWith(3, 20);
    expect(await within(await drinks()).findByText('Martini')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add Martini' })).not.toBeInTheDocument();
    expect(screen.getByText('2 drinks')).toBeInTheDocument();
  });

  it("says so when a drink wasn't added, and lets you try again", async () => {
    vi.mocked(api.addMenuItem).mockRejectedValue(new Error('nope'));
    const { user } = renderPlanner();
    await user.click(await screen.findByRole('button', { name: 'Add Martini' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("Martini wasn't added");
    expect(screen.getByRole('button', { name: 'Add Martini' })).toBeEnabled();
  });

  it('writes a new recipe in a drawer and puts it on this menu', async () => {
    const gimlet = recipe(30, 'Gimlet', gin);
    vi.mocked(api.createRecipe).mockResolvedValue(gimlet);
    vi.mocked(api.addMenuItem).mockResolvedValue(menu({ items: [...menu().items, itemOf(5, gimlet)] }));
    const { user } = renderPlanner();
    await user.click(await screen.findByRole('button', { name: '+ New recipe, added to this menu' }));
    const sheet = screen.getByRole('dialog', { name: 'New recipe' });
    await user.type(await within(sheet).findByLabelText('Name'), 'Gimlet');
    await user.type(within(sheet).getByRole('textbox', { name: /ingredient/i }), '1.5 oz gin');
    await user.click(within(sheet).getByRole('button', { name: /Save recipe/ }));

    await waitFor(() => expect(api.addMenuItem).toHaveBeenCalledWith(3, 30));
    expect(await within(await drinks()).findByText('Gimlet')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('asks before losing a half-written recipe', async () => {
    const { user } = renderPlanner();
    await user.click(await screen.findByRole('button', { name: '+ New recipe, added to this menu' }));
    await user.type(await screen.findByLabelText('Name'), 'Gim');
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Keep editing' }));
    expect(screen.getByLabelText('Name')).toHaveValue('Gim');

    await user.click(screen.getByRole('button', { name: '‹ Back to the menu' }));
    await user.click(screen.getByRole('button', { name: 'Leave' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(api.createRecipe).not.toHaveBeenCalled();
  });

  it('asks when the page itself is left, and Escape answers only that question', async () => {
    const { user } = renderPlanner();
    await user.click(await screen.findByRole('button', { name: '+ New recipe, added to this menu' }));
    await user.type(await screen.findByLabelText('Name'), 'Gim');
    await user.click(screen.getByRole('link', { name: /All menus/ }));
    await screen.findByRole('dialog', { name: 'Leave without saving?' });
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Leave without saving?' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveValue('Gim');
  });
});

describe('the drinks on the menu', () => {
  it('warns about what is out, opens in place, and is removed', async () => {
    vi.mocked(api.fetchMenu).mockResolvedValue(menu({ items: [itemOf(4, sour)] }));
    vi.mocked(api.removeMenuItem).mockResolvedValue(undefined);
    const { user } = renderPlanner();
    const row = within(await drinks()).getByRole('button', { name: /^Yuzu Sour/ });
    expect(row).toHaveTextContent('Yuzu out');
    await user.click(row);
    expect(screen.getAllByText('1½ oz')).toHaveLength(2);

    await user.dblClick(screen.getByRole('button', { name: 'Remove Yuzu Sour from the menu' }));
    expect(api.removeMenuItem).toHaveBeenCalledExactlyOnceWith(4);
    expect(await screen.findByText('No drinks yet')).toBeInTheDocument();
  });
});

describe('editing the menu', () => {
  it('renames it in place', async () => {
    vi.mocked(api.updateMenu).mockResolvedValue(menu({ name: 'Saturday' }));
    const { user } = renderPlanner();
    await user.click(await screen.findByRole('button', { name: 'Edit menu' }));
    const name = screen.getByLabelText('Menu name');
    await user.clear(name);
    await user.type(name, ' Saturday {Enter}');
    expect(api.updateMenu).toHaveBeenCalledWith(3, { name: 'Saturday' });
    expect(await screen.findByRole('heading', { name: 'Saturday' })).toBeInTheDocument();
  });

  it('needs a name, and Escape puts the old one back', async () => {
    const { user } = renderPlanner();
    await user.click(await screen.findByRole('button', { name: 'Edit menu' }));
    await user.clear(screen.getByLabelText('Menu name'));
    await user.keyboard('{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('Give the menu a name.');
    await user.keyboard('{Escape}');
    expect(screen.getByRole('heading', { name: 'Friday Night' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit menu' })).toHaveFocus();
    expect(api.updateMenu).not.toHaveBeenCalled();
  });

  it('deletes it after asking, and goes to all menus', async () => {
    vi.mocked(api.deleteMenu).mockResolvedValue(undefined);
    const { user } = renderPlanner();
    await user.click(await screen.findByRole('button', { name: 'Edit menu' }));
    await user.click(screen.getByRole('button', { name: 'Delete menu' }));
    expect(api.deleteMenu).not.toHaveBeenCalled();
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete menu' }));
    expect(api.deleteMenu).toHaveBeenCalledWith(3);
    expect(await screen.findByRole('heading', { name: 'Menus' })).toBeInTheDocument();
  });
});

describe('going live', () => {
  const idle = menu({ is_active: false });

  it('goes live straight away when no other menu is', async () => {
    vi.mocked(api.fetchMenu).mockResolvedValue(idle);
    vi.mocked(api.fetchMenus).mockResolvedValue([idle]);
    vi.mocked(api.activateMenu).mockResolvedValue(menu());
    const { user } = renderPlanner();
    expect(await screen.findByText('Not live')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Go live' }));
    expect(await screen.findByText('Live for guests')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Go live' })).not.toBeInTheDocument();
  });

  it('names the live menu it would replace, and asks first', async () => {
    vi.mocked(api.fetchMenu).mockResolvedValue(idle);
    vi.mocked(api.fetchMenus).mockResolvedValue([idle, menu({ id: 9, name: 'Tiki Night' })]);
    vi.mocked(api.activateMenu).mockResolvedValue(menu());
    const { user } = renderPlanner();
    await user.click(await screen.findByRole('button', { name: 'Go live' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('Tiki Night is live now');
    expect(api.activateMenu).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Go live' }));
    expect(api.activateMenu).toHaveBeenCalledWith(3);
  });
});

it('asks before going live when it could not check for another live menu', async () => {
  vi.mocked(api.fetchMenu).mockResolvedValue(menu({ is_active: false }));
  vi.mocked(api.fetchMenus).mockRejectedValue(new Error('offline'));
  const { user } = renderPlanner();
  await user.click(await screen.findByRole('button', { name: 'Go live' }));
  expect(screen.getByRole('dialog')).toHaveTextContent('If another menu is live');
  expect(api.activateMenu).not.toHaveBeenCalled();
});

describe('the tabs', () => {
  it('reopens a menu on the tab it was left on', async () => {
    const first = renderPlanner();
    await first.user.click(await screen.findByRole('tab', { name: 'Share' }));
    first.unmount();
    renderPlanner();
    expect(await screen.findByRole('tab', { name: 'Share' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByLabelText('Link for guests')).toHaveValue(`${window.location.origin}/share/${menu().share_token}`);
  });

  it('moves between them with the arrow keys', async () => {
    const { user } = renderPlanner();
    await user.click(await screen.findByRole('tab', { name: 'Add' }));
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Look' })).toHaveFocus();
  });

  it('gives the drinks a tab of their own on a phone', async () => {
    asPhone();
    const { user } = renderPlanner();
    expect(await screen.findByRole('tab', { name: 'Drinks' })).toHaveAttribute('aria-selected', 'true');
    await user.click(screen.getByRole('tab', { name: 'Add' }));
    expect(screen.queryByRole('list', { name: 'Drinks on this menu' })).not.toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Your recipes' })).toBeInTheDocument();
  });

  it("tells you guests can't order from a menu that isn't live", async () => {
    vi.mocked(api.fetchMenu).mockResolvedValue(menu({ is_active: false }));
    const { user } = renderPlanner();
    await user.click(await screen.findByRole('tab', { name: 'Share' }));
    expect(screen.getByText(/can't order until you go live/)).toBeInTheDocument();
  });
});

describe('notes for guests', () => {
  it('previews the notes and saves them', async () => {
    const saved = '# Neat Pours\n- Hibiki Harmony';
    vi.mocked(api.updateMenu).mockResolvedValue(menu({ notes: saved }));
    const { user } = renderPlanner();
    await user.click(await screen.findByRole('button', { name: '+ Add notes' }));
    await user.type(screen.getByLabelText('Notes for guests', { selector: 'textarea' }), '# Neat Pours{enter}- Hibiki Harmony');
    expect(within(screen.getByRole('region', { name: 'More from the bar' })).getByRole('listitem')).toHaveTextContent('Hibiki Harmony');
    await user.click(screen.getByRole('button', { name: 'Save notes' }));
    expect(api.updateMenu).toHaveBeenCalledWith(3, { notes: saved });
    expect(await screen.findByRole('button', { name: 'Edit notes' })).toBeInTheDocument();
  });

  it('keeps what was typed while a phone shows another tab', async () => {
    asPhone();
    const { user } = renderPlanner();
    await user.click(await screen.findByRole('button', { name: '+ Add notes' }));
    await user.type(screen.getByLabelText('Notes for guests', { selector: 'textarea' }), 'Ask about umeshu');
    await user.click(screen.getByRole('tab', { name: 'Add' }));
    await user.click(screen.getByRole('tab', { name: 'Drinks' }));
    expect(screen.getByLabelText('Notes for guests', { selector: 'textarea' })).toHaveValue('Ask about umeshu');
  });

  it('keeps what was typed when saving fails', async () => {
    vi.mocked(api.updateMenu).mockRejectedValue(new Error('nope'));
    const { user } = renderPlanner();
    await user.click(await screen.findByRole('button', { name: '+ Add notes' }));
    const box = screen.getByLabelText('Notes for guests', { selector: 'textarea' });
    await user.type(box, 'Ask about umeshu');
    await user.click(screen.getByRole('button', { name: 'Save notes' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("The notes didn't save");
    expect(box).toHaveValue('Ask about umeshu');
  });
});

describe('when something fails', () => {
  it('says the menu did not load, with a way back', async () => {
    vi.mocked(api.fetchMenu).mockRejectedValue(new Error('404'));
    renderPlanner();
    expect(await screen.findByRole('alert')).toHaveTextContent("This menu didn't load");
    expect(screen.getByRole('link', { name: '‹ All menus' })).toHaveAttribute('href', '/menus');
  });

  it('loads the recipes again on request', async () => {
    vi.mocked(api.fetchRecipes).mockRejectedValueOnce(new Error('offline'));
    const { user } = renderPlanner();
    await user.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('button', { name: 'Add Martini' })).toBeInTheDocument();
  });

  it('keeps the menu when deleting it fails', async () => {
    vi.mocked(api.deleteMenu).mockRejectedValue(new Error('nope'));
    const { user } = renderPlanner();
    await user.click(await screen.findByRole('button', { name: 'Edit menu' }));
    await user.click(screen.getByRole('button', { name: 'Delete menu' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete menu' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("The menu wasn't deleted");
  });
});

describe('all menus', () => {
  it('puts the live menu first and opens a menu from its card', async () => {
    vi.mocked(api.fetchMenus).mockResolvedValue([menu({ id: 4, name: 'Autumn', is_active: false }), menu()]);
    renderAt('/menus', <MenuList />);
    const cards = await screen.findAllByRole('listitem');
    expect(cards.map(c => within(c).getByRole('heading').textContent)).toEqual(['Friday Night', 'Autumn']);
    expect(within(cards[0]).getByText('Live for guests')).toBeInTheDocument();
    expect(within(cards[1]).getByRole('link')).toHaveAttribute('href', '/menus/4');
  });
});
