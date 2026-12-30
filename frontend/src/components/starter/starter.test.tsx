import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../App';
import * as api from '../../services/cocktailsApi';
import { user as host } from '../../test/fixtures';
import { renderAt } from '../../test/render';
import type { StarterBar, StarterDrink } from '../../types/cocktails';
import { missing, needs } from './starter';

vi.mock('../../services/cocktailsApi');

const part = (name: string) => ({ name, category: { name: 'Any' } });
const drink = (name: string, ...parts: string[]): StarterDrink =>
  ({ name, glass: 'rocks', garnish: 'Orange peel', ingredients: parts.map(p => ({ ingredient: part(p), amount: 1, unit: 'oz' })) });

const negroni = drink('Negroni', 'Gin', 'Campari', 'Sweet vermouth');
const bar: StarterBar = {
  offered: true,
  ingredients: ['Gin', 'Campari', 'Sweet vermouth', 'Lime juice'].map(part),
  drinks: [negroni, drink('Gimlet', 'Gin', 'Lime juice')],
};

beforeEach(() => {
  vi.mocked(api.fetchSession).mockResolvedValue({ ...host, offer_starter_bar: true });
  vi.mocked(api.fetchStarterBar).mockResolvedValue(bar);
  vi.mocked(api.addStarterBar).mockResolvedValue();
  vi.mocked(api.declineStarterBar).mockResolvedValue();
  vi.mocked(api.fetchOrders).mockResolvedValue([]);
  vi.mocked(api.fetchMenus).mockResolvedValue([]);
  vi.mocked(api.fetchRecipes).mockResolvedValue([]);
});

const offer = () => screen.findByRole('region', { name: 'Start with a few classics?' });
const emptyHome = () => screen.findByRole('link', { name: 'Make your first menu' });

describe('what a drink needs', () => {
  it('is what is not ticked, in a sentence', () => {
    expect(needs(missing(negroni, new Set(['Gin'])))).toBe('Needs Campari, sweet vermouth');
    expect(needs(missing(negroni, new Set(['Gin', 'Campari', 'Sweet vermouth'])))).toBe('You can make this now');
  });
});

describe('the offer on Home', () => {
  it('leads to the list of what is in it', async () => {
    const { user } = renderAt('/', <App />);
    expect(await offer()).toHaveTextContent('2 drinks and the 4 ingredients they use');
    await user.click(screen.getByRole('link', { name: "See what's in it" }));
    expect(await screen.findByRole('heading', { name: 'Which of these do you have?' })).toBeInTheDocument();
  });

  it('is only for accounts that are offered it', async () => {
    vi.mocked(api.fetchSession).mockResolvedValue(host);
    renderAt('/', <App />);
    expect(await emptyHome()).toBeInTheDocument();
    expect(api.fetchStarterBar).not.toHaveBeenCalled();
  });

  it('asks before turning it down, and then stays away', async () => {
    const { user } = renderAt('/', <App />);
    await offer();
    await user.click(screen.getByRole('button', { name: 'No thanks' }));
    await user.click(screen.getByRole('button', { name: 'Go back' }));
    expect(api.declineStarterBar).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'No thanks' }));
    await user.click(screen.getByRole('button', { name: 'Yes, start empty' }));
    expect(await emptyHome()).toBeInTheDocument();
    expect(api.declineStarterBar).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('link', { name: /^Recipes/ }));
    await user.click(screen.getByRole('link', { name: /^Home/ }));
    expect(await emptyHome()).toBeInTheDocument();
  });

  it('says so when turning it down fails, and is still there', async () => {
    vi.mocked(api.declineStarterBar).mockRejectedValue(new Error('No connection'));
    const { user } = renderAt('/', <App />);
    await offer();
    await user.click(screen.getByRole('button', { name: 'No thanks' }));
    await user.click(screen.getByRole('button', { name: 'Yes, start empty' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No connection');
    expect(screen.getByRole('link', { name: "See what's in it" })).toBeInTheDocument();
  });

  it.each([
    ['they have added a recipe since signing in', () => vi.mocked(api.fetchStarterBar).mockResolvedValue({ ...bar, offered: false })],
    ["it can't be loaded", () => vi.mocked(api.fetchStarterBar).mockRejectedValue(new Error('offline'))],
  ])('gives way to the usual page when %s', async (_, arrange) => {
    arrange();
    renderAt('/', <App />);
    expect(await emptyHome()).toBeInTheDocument();
  });
});

describe('ticking what you have', () => {
  const box = (name: string) => screen.findByRole('checkbox', { name });
  const drinks = () => within(screen.getByRole('region', { name: 'Drinks' })).getAllByRole('listitem').map(li => li.textContent);

  it('shows what each drink still needs, and how many you can make', async () => {
    const { user } = renderAt('/starter-bar', <App />);
    expect(await box('Gin')).not.toBeChecked();
    await user.click(await box('Gin'));
    await user.click(await box('Lime juice'));
    expect(drinks()).toEqual(['NegroniNeeds Campari, sweet vermouth', 'GimletYou can make this now']);
    expect(screen.getByText('You can make 1 of the 2')).toBeInTheDocument();
    await user.click(await box('Gin'));
    expect(screen.getByText('You can make 0 of the 2')).toBeInTheDocument();
  });

  it('ticks them all, or none', async () => {
    const { user } = renderAt('/starter-bar', <App />);
    await user.click(await screen.findByRole('button', { name: 'I have them all' }));
    expect(screen.getByText('You can make 2 of the 2')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Untick them all' }));
    expect(await box('Gin')).not.toBeChecked();
  });

  it('adds it with what was ticked, and opens the recipes', async () => {
    const { user } = renderAt('/starter-bar', <App />);
    await user.click(await box('Gin'));
    await user.click(screen.getByRole('button', { name: 'Add 2 drinks and 4 ingredients' }));
    expect(api.addStarterBar).toHaveBeenCalledWith(['Gin']);
    await waitFor(() => expect(api.fetchRecipes).toHaveBeenCalled());
    await user.click(screen.getByRole('link', { name: /^Home/ }));
    expect(await emptyHome()).toBeInTheDocument();
  });

  it('keeps the ticks and says why when it fails', async () => {
    vi.mocked(api.addStarterBar).mockRejectedValue(new Error('No connection'));
    const { user } = renderAt('/starter-bar', <App />);
    await user.click(await box('Gin'));
    await user.click(screen.getByRole('button', { name: /^Add 2 drinks/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No connection');
    expect(await box('Gin')).toBeChecked();
    expect(screen.getByRole('button', { name: /^Add 2 drinks/ })).toBeEnabled();
  });

  it('goes Home once it has been answered', async () => {
    vi.mocked(api.fetchStarterBar).mockResolvedValue({ ...bar, offered: false });
    renderAt('/starter-bar', <App />);
    expect(await emptyHome()).toBeInTheDocument();
  });
});
