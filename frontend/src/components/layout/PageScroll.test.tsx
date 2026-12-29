import { fireEvent, screen, waitFor } from '@testing-library/react';
import { useNavigate } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../App';
import * as api from '../../services/cocktailsApi';
import { menu, negroni, user } from '../../test/fixtures';
import { asPhone } from '../../test/media';
import { renderAt } from '../../test/render';
import { PAGE_SCROLLER_ID } from '../../utils/pageScroll';
import { pageOf } from './pageOf';

vi.mock('../../services/cocktailsApi');

/** The app, and the browser's own Back button. */
function Browser() {
  const navigate = useNavigate();
  return <><button onClick={() => navigate(-1)}>Browser back</button><App /></>;
}

const scroller = () => document.getElementById(PAGE_SCROLLER_ID)!;

beforeEach(() => {
  asPhone();
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  vi.mocked(api.fetchSession).mockResolvedValue(user);
  vi.mocked(api.fetchOrders).mockResolvedValue([]);
  vi.mocked(api.fetchRecipes).mockResolvedValue([negroni]);
  vi.mocked(api.fetchRecipe).mockResolvedValue(negroni);
  vi.mocked(api.fetchIngredients).mockResolvedValue([]);
  vi.mocked(api.fetchCategories).mockResolvedValue([]);
  vi.mocked(api.fetchMenus).mockResolvedValue([menu()]);
  vi.mocked(api.updateProfile).mockResolvedValue({ ...user, avatar_glass: 'coupe' });
  sessionStorage.clear();
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('where a page is scrolled on a phone', () => {
  it('opens a recipe at its top, and goes back to the list where it was', async () => {
    const { user: u } = renderAt('/recipes', <Browser />);
    const row = await screen.findByRole('link', { name: /Negroni/ });
    scroller().scrollTop = 480;
    await u.click(row);
    await screen.findByRole('heading', { level: 1, name: 'Negroni' });
    expect(scroller().scrollTop).toBe(0);
    await u.click(screen.getByRole('link', { name: '← Recipes' }));
    await screen.findByRole('link', { name: /Negroni/ });
    expect(scroller().scrollTop).toBe(480);
  });

  it("scrolls the front page inside the screen, and the browser's Back returns to where you were", async () => {
    vi.mocked(api.fetchSession).mockResolvedValue(null);
    const { user: u } = renderAt('/', <Browser />);
    const link = await screen.findByRole('link', { name: 'Take a look inside' });
    scroller().scrollTop = 420;
    await u.click(link);
    await screen.findByRole('heading', { level: 1, name: 'Take a look inside' });
    await u.click(screen.getByRole('button', { name: 'Browser back' }));
    await screen.findByRole('heading', { level: 1, name: /Your guests order/ });
    await waitFor(() => expect(scroller().scrollTop).toBe(420));
  });

  it("starts a page from the nav at its top, and the browser's Back returns to where you were", async () => {
    const { user: u } = renderAt('/menus', <Browser />);
    await screen.findByRole('heading', { name: 'Menus' });
    scroller().scrollTop = 300;
    await u.click(screen.getByRole('link', { name: 'Orders' }));
    await screen.findByRole('heading', { name: 'Orders' });
    expect(scroller().scrollTop).toBe(0);
    await u.click(screen.getByRole('button', { name: 'Browser back' }));
    await screen.findByRole('heading', { name: 'Menus' });
    await waitFor(() => expect(scroller().scrollTop).toBe(300));
  });

  it('offers a way back to the top once a page is well scrolled', async () => {
    const { user: u } = renderAt('/recipes', <Browser />);
    await screen.findByRole('link', { name: /Negroni/ });
    expect(screen.queryByRole('button', { name: 'Back to top' })).not.toBeInTheDocument();
    scroller().scrollTop = 900;
    fireEvent.scroll(scroller());
    await u.click(screen.getByRole('button', { name: 'Back to top' }));
    expect(scroller().scrollTop).toBe(0);
    fireEvent.scroll(scroller());
    expect(screen.queryByRole('button', { name: 'Back to top' })).not.toBeInTheDocument();
  });

  it('keeps its place while a list is filtered', async () => {
    const { user: u } = renderAt('/recipes', <Browser />);
    await screen.findByRole('link', { name: /Negroni/ });
    scroller().scrollTop = 40;
    await u.type(screen.getByRole('searchbox'), 'neg');
    expect(scroller().scrollTop).toBe(40);
  });

  it('puts the account page back where it was once a picture is saved', async () => {
    const { user: u } = renderAt('/account', <Browser />);
    await u.click(await screen.findByRole('button', { name: 'Change picture' }));
    scroller().scrollTop = 90;   // scrolled to reach Save
    await u.click(screen.getByRole('radio', { name: 'Coupe' }));
    await u.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByText('Saved');
    expect(scroller().scrollTop).toBe(0);
  });
});

describe('pageOf', () => {
  it('counts what opens beside or over a list as the same page, except on a phone', () => {
    expect(pageOf('/recipes/5', false)).toBe('/recipes');
    expect(pageOf('/ingredients/categories', false)).toBe('/ingredients');
    expect(pageOf('/recipes/5/edit', false)).toBe('/recipes/5/edit');
    expect(pageOf('/recipes/5', true)).toBe('/recipes/5');
  });
});
