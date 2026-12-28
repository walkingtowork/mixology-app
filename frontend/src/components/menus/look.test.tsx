import { screen, within } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../../services/cocktailsApi';
import { menu, negroni } from '../../test/fixtures';
import { renderAt } from '../../test/render';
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

const save = () => screen.getByRole('button', { name: 'Save look' });
const idle = menu({ is_active: false });

describe('choosing a look', () => {
  it('tries a look out without saving it, and keeps the saved one marked', async () => {
    const { user } = await openLook();
    expect(look('Plain')).toBeChecked();
    expect(save()).toBeDisabled();
    await user.click(look('Autumn'));
    await user.click(look('Little Ghost'));
    expect(look('Little Ghost')).toBeChecked();
    expect(screen.getByText('Not saved yet')).toBeInTheDocument();
    expect(look('Plain Saved')).toBeInTheDocument();
    expect(api.updateMenu).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(look('Plain')).toBeChecked();
    expect(save()).toBeDisabled();
  });

  it("saves straight away when the menu isn't live", async () => {
    vi.mocked(api.fetchMenu).mockResolvedValue(idle);
    const { user } = await openLook();
    await user.click(look('Little Ghost'));
    await user.click(save());
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(api.updateMenu).toHaveBeenCalledExactlyOnceWith(3, { top_decoration: 'ghost', bottom_decoration: 'pumpkin' });
    expect(await screen.findByText('What guests will see')).toBeInTheDocument();
    expect(look('Little Ghost')).toBeChecked();
  });

  it('asks before changing a live menu, and cancelling keeps the choice', async () => {
    const { user } = await openLook();
    await user.click(look('Autumn'));
    await user.click(save());
    const dialog = screen.getByRole('dialog', { name: 'Change the look of a live menu?' });
    expect(dialog).toHaveTextContent('Friday Night is live');
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(api.updateMenu).not.toHaveBeenCalled();
    expect(look('Autumn')).toBeChecked();

    await user.click(save());
    await user.click(screen.getByRole('button', { name: 'Change look' }));
    expect(api.updateMenu).toHaveBeenCalledExactlyOnceWith(3, { top_decoration: 'maple', bottom_decoration: 'pumpkin' });
    expect(await screen.findByText('What guests see now')).toBeInTheDocument();
  });

  it('keeps the choice when saving fails, to try again', async () => {
    vi.mocked(api.fetchMenu).mockResolvedValue(idle);
    vi.mocked(api.updateMenu).mockRejectedValue(new Error('offline'));
    const { user } = await openLook();
    await user.click(look('Autumn'));
    await user.click(save());
    expect(await screen.findByRole('alert')).toHaveTextContent("The look didn't save");
    expect(look('Autumn')).toBeChecked();
    expect(save()).toBeEnabled();
  });

  it('keeps an unsaved look while another tab is open', async () => {
    const { user } = await openLook();
    await user.click(look('Cobweb'));
    await user.click(screen.getByRole('tab', { name: 'Add' }));
    await user.click(screen.getByRole('tab', { name: 'Look' }));
    expect(look('Cobweb')).toBeChecked();
    expect(screen.getByText('Not saved yet')).toBeInTheDocument();
  });
});

describe('mixing your own corners', () => {
  it('changes one corner and keeps the other', async () => {
    vi.mocked(api.fetchMenu).mockResolvedValue({ ...idle, top_decoration: 'ume', bottom_decoration: 'taco' });
    const { user } = await openLook();
    await user.click(screen.getByRole('button', { name: 'Mix your own corners' }));
    const bottom = screen.getByRole('radiogroup', { name: 'Bottom right' });
    await user.click(within(bottom).getByRole('radio', { name: 'Pumpkins' }));
    expect(within(bottom).getByRole('radio', { name: 'Taco Saved' })).not.toBeChecked();
    await user.click(save());
    expect(api.updateMenu).toHaveBeenCalledWith(3, { top_decoration: 'ume', bottom_decoration: 'pumpkin' });
  });

  it('opens on the corners when they match no ready-made look, and Undo returns to them', async () => {
    vi.mocked(api.fetchMenu).mockResolvedValue(menu({ top_decoration: 'bats', bottom_decoration: 'taco' }));
    const { user } = await openLook();
    expect(screen.getByRole('radiogroup', { name: 'Top left' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '‹ Ready-made looks' }));
    for (const radio of screen.getAllByRole('radio')) expect(radio).not.toBeChecked();

    await user.click(look('Autumn'));
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(within(screen.getByRole('radiogroup', { name: 'Top left' })).getByRole('radio', { name: 'Bats & Moon' })).toBeChecked();
  });
});

describe('the guest preview', () => {
  it('says when guests see it', async () => {
    vi.mocked(api.fetchMenu).mockResolvedValue(idle);
    await openLook();
    expect(screen.getByRole('img', { name: 'Preview of the guest page' })).toBeInTheDocument();
    expect(screen.getByText('What guests will see')).toBeInTheDocument();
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
