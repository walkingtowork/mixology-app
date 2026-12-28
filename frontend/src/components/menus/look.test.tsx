import { act, screen, waitFor, within } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../../services/cocktailsApi';
import { menu, negroni } from '../../test/fixtures';
import { renderAt } from '../../test/render';
import type { Menu } from '../../types/cocktails';
import GuestPage from './GuestPage';
import MenuPlanner from './MenuPlanner';
import NewMenu from './NewMenu';

vi.mock('../../services/cocktailsApi');

const routes = (
  <Routes>
    <Route path="/menus/new" element={<NewMenu />} />
    <Route path="/menus/:id" element={<MenuPlanner />} />
  </Routes>
);
async function openLook() {
  const view = renderAt('/menus/3', routes);
  await view.user.click(await screen.findByRole('tab', { name: 'Look' }));
  return view;
}
const look = (name: string) => screen.getByRole('radio', { name });

beforeEach(() => {
  vi.mocked(api.fetchMenu).mockResolvedValue(menu());
  vi.mocked(api.fetchMenus).mockResolvedValue([menu()]);
  vi.mocked(api.fetchRecipes).mockResolvedValue([negroni]);
  vi.mocked(api.updateMenu).mockResolvedValue(menu());
});

describe('choosing a look', () => {
  it('shows the one the menu has, and saves another at once', async () => {
    const { user } = await openLook();
    expect(look('Plain')).toBeChecked();
    await user.click(look('Little Ghost'));
    expect(look('Little Ghost')).toBeChecked();
    expect(api.updateMenu).toHaveBeenCalledExactlyOnceWith(3, { top_decoration: 'ghost', bottom_decoration: 'pumpkin' });
  });

  it('goes back to the saved look when saving fails', async () => {
    vi.mocked(api.updateMenu).mockRejectedValue(new Error('offline'));
    const { user } = await openLook();
    await user.click(look('Autumn'));
    expect(await screen.findByRole('alert')).toHaveTextContent("The new look didn't save");
    expect(look('Plain')).toBeChecked();
  });

  it('saves one at a time, and only the last of several quick choices', async () => {
    let finish!: (m: Menu) => void;
    vi.mocked(api.updateMenu).mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    const { user } = await openLook();
    await user.click(look('Autumn'));
    await user.click(look('Cobweb'));
    await user.click(look('Black Cat'));
    expect(api.updateMenu).toHaveBeenCalledTimes(1);

    await act(async () => finish(menu()));
    await waitFor(() => expect(api.updateMenu).toHaveBeenCalledTimes(2));
    expect(api.updateMenu).toHaveBeenLastCalledWith(3, { top_decoration: 'black_cat', bottom_decoration: 'pumpkin' });
    expect(look('Black Cat')).toBeChecked();
  });

  it('goes back to the last look that did save, not the first', async () => {
    let finish!: (m: Menu) => void;
    vi.mocked(api.updateMenu)
      .mockReturnValueOnce(new Promise(resolve => { finish = resolve; }))
      .mockRejectedValueOnce(new Error('offline'));
    const { user } = await openLook();
    await user.click(look('Autumn'));
    await user.click(look('Cobweb'));
    await act(async () => finish(menu()));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(look('Autumn')).toBeChecked();
  });
});

describe('mixing your own corners', () => {
  it('changes one corner and keeps the other', async () => {
    vi.mocked(api.fetchMenu).mockResolvedValue(menu({ top_decoration: 'ume', bottom_decoration: 'taco' }));
    const { user } = await openLook();
    await user.click(screen.getByRole('button', { name: 'Mix your own corners' }));
    const bottom = screen.getByRole('radiogroup', { name: 'Bottom right' });
    await user.click(within(bottom).getByRole('radio', { name: 'Pumpkins' }));
    expect(api.updateMenu).toHaveBeenCalledWith(3, { top_decoration: 'ume', bottom_decoration: 'pumpkin' });
    expect(within(screen.getByRole('radiogroup', { name: 'Top left' })).getByRole('radio', { name: 'Ume Blossom Branch' })).toBeChecked();
  });

  it('opens on the corners when they match no ready-made look', async () => {
    vi.mocked(api.fetchMenu).mockResolvedValue(menu({ top_decoration: 'bats', bottom_decoration: 'taco' }));
    const { user } = await openLook();
    expect(screen.getByRole('radiogroup', { name: 'Top left' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '‹ Ready-made looks' }));
    for (const radio of screen.getAllByRole('radio')) expect(radio).not.toBeChecked();
  });
});

describe('the guest preview', () => {
  it('says when guests see it', async () => {
    vi.mocked(api.fetchMenu).mockResolvedValue(menu({ is_active: false }));
    await openLook();
    expect(screen.getByRole('img', { name: 'Preview of the guest page' })).toBeInTheDocument();
    expect(screen.getByText('What guests will see once it’s live')).toBeInTheDocument();
  });

  it('draws the menu with its drinks and notes', () => {
    renderAt('/', <GuestPage menu={menu({ notes: '# Neat pours' })} action={r => <button>Order {r.name}</button>} />);
    expect(screen.getByRole('heading', { name: 'Friday Night' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Order Negroni' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Neat pours' })).toBeInTheDocument();
  });
});

describe('a new menu', () => {
  it('asks for a name and opens in the planner', async () => {
    vi.mocked(api.createMenu).mockResolvedValue(menu());
    const { user } = renderAt('/menus/new', routes);
    await user.click(screen.getByRole('button', { name: 'Create menu' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Give the menu a name.');
    expect(api.createMenu).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText('Name'), ' Friday Night {Enter}');
    expect(api.createMenu).toHaveBeenCalledExactlyOnceWith('Friday Night');
    expect(await screen.findByRole('tab', { name: 'Add' })).toHaveAttribute('aria-selected', 'true');
  });

  it('keeps the name when it was not created', async () => {
    vi.mocked(api.createMenu).mockRejectedValue(new Error('offline'));
    const { user } = renderAt('/menus/new', routes);
    await user.type(screen.getByLabelText('Name'), 'Tiki{Enter}');
    expect(await screen.findByRole('alert')).toHaveTextContent("The menu wasn't created");
    expect(screen.getByLabelText('Name')).toHaveValue('Tiki');
  });
});
