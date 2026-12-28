import { screen, within } from '@testing-library/react';
import { Link, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../../services/cocktailsApi';
import { asPhone } from '../../test/media';
import { renderAt } from '../../test/render';
import { recordScrollIntoView } from '../../test/scrollIntoView';
import type { IngredientCategory, LibraryRecipe } from '../../types/cocktails';
import RecipeEditor from './RecipeEditor';
import RecipeDetail from './RecipeDetail';
import RecipeLibrary from './RecipeLibrary';
import { SCROLL_KEY } from './library';

vi.mock('../../services/cocktailsApi');

const gin = { id: 1, name: 'Gin' } as IngredientCategory;
const rum = { id: 2, name: 'Rum' } as IngredientCategory;

function recipe(id: number, name: string, parts: [string, IngredientCategory, number][], extra: Partial<LibraryRecipe> = {}) {
  return {
    id, name, description: null, notes: null, garnish: null, glass: 'coupe', source_url: null, menus: [],
    ingredients: parts.map(([ing, category, stock], i) => ({
      id: id * 10 + i, amount: i === 0 ? 2 : 0.75, unit: 'oz',
      ingredient: { id: id * 10 + i, name: ing, category, is_generic: false, stock_level: stock },
    })),
    ...extra,
  } as LibraryRecipe;
}

const aviation = recipe(1, 'Aviation', [['London dry gin', gin, 75], ['Crème de violette', gin, 0]]);
const daiquiri = recipe(2, 'Daiquiri', [['White rum', rum, 75], ['Lime juice', rum, 75]], {
  menus: [{ id: 9, name: 'Friday Night' }], garnish: 'Lime wheel',
});
const bramble = recipe(3, 'Bramble', [['Gin', gin, 100], ['Blackberry liqueur', gin, 25]]);
const RECIPES = [aviation, daiquiri, bramble];

const library = (
  <Routes>
    <Route path="/recipes" element={<RecipeLibrary />}>
      <Route path=":id" element={<RecipeDetail />} />
    </Route>
    <Route path="/recipes/:id/edit" element={<RecipeEditor />} />
  </Routes>
);

const rowNames = () => within(screen.getByRole('region', { name: 'Recipe list' }))
  .getAllByRole('link').map(a => a.querySelector('.library-row-name')?.textContent).filter(Boolean);

beforeEach(() => {
  sessionStorage.clear();
  vi.mocked(api.fetchRecipes).mockResolvedValue(RECIPES);
  vi.mocked(api.fetchRecipe).mockImplementation(async id => RECIPES.find(r => r.id === id)!);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the recipe library', () => {
  it('lists every recipe A–Z under letter headings', async () => {
    renderAt('/recipes', library);
    expect(await screen.findByText('3 recipes')).toBeInTheDocument();
    expect(rowNames()).toEqual(['Aviation', 'Bramble', 'Daiquiri']);
    expect(screen.getByRole('heading', { level: 2, name: 'A' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Pick a recipe' })).toBeInTheDocument();
  });

  it('searches as you type, through ingredients too, and keeps the search in the address', async () => {
    const { user } = renderAt('/recipes', library);
    await user.type(await screen.findByRole('searchbox', { name: 'Search recipes' }), 'creme');
    expect(rowNames()).toEqual(['Aviation']);
    expect(screen.getByText('Showing 1 of 3')).toBeInTheDocument();
    // The open recipe link carries the search, so the list is the same when it comes back.
    expect(screen.getByRole('link', { name: /Aviation/ })).toHaveAttribute('href', '/recipes/1?q=creme');
  });

  it('starts a fresh list when the Recipes link is followed mid-search', async () => {
    const { user } = renderAt('/recipes', <><Link to="/recipes">All recipes</Link>{library}</>);
    const box = await screen.findByRole('searchbox', { name: 'Search recipes' });
    await user.type(box, 'gin');
    expect(rowNames()).toEqual(['Aviation', 'Bramble']);
    await user.click(screen.getByRole('link', { name: 'All recipes' }));
    expect(box).toHaveValue('');
    expect(rowNames()).toHaveLength(3);
  });

  it('opens with the filters from the address', async () => {
    renderAt('/recipes?cat=2', library);
    expect(await screen.findByText('Showing 1 of 3')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Filter by ingredient' })).toHaveTextContent('Rum');
  });

  it('filters to what you can make now, and to what is on a menu', async () => {
    const { user } = renderAt('/recipes', library);
    await user.click(await screen.findByRole('button', { name: 'Can make now' }));
    expect(rowNames()).toEqual(['Bramble', 'Daiquiri']);
    await user.click(screen.getByRole('button', { name: 'On a menu' }));
    expect(rowNames()).toEqual(['Daiquiri']);
  });

  it('filters by a kind of ingredient, with how many recipes use each, and clears it', async () => {
    const { user } = renderAt('/recipes', library);
    const filter = await screen.findByRole('combobox', { name: 'Filter by ingredient' });
    expect(filter).toHaveTextContent('Ingredient');
    await user.click(filter);
    expect(screen.getAllByRole('option').map(o => o.textContent)).toEqual(['Any ingredient', 'Gin2', 'Rum1']);
    await user.click(screen.getByRole('option', { name: /^Gin/ }));
    expect(rowNames()).toEqual(['Aviation', 'Bramble']);
    expect(filter).toHaveTextContent('Gin');
    await user.click(filter);
    await user.click(screen.getByRole('option', { name: 'Any ingredient' }));
    expect(rowNames()).toHaveLength(3);
    expect(filter).toHaveTextContent('Ingredient');
  });

  it('says when nothing matches, and clears the filters but keeps the sort', async () => {
    const { user } = renderAt('/recipes?sort=newest', library);
    await user.type(await screen.findByRole('searchbox', { name: 'Search recipes' }), 'zzz');
    expect(screen.getByText('Nothing matches.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(rowNames()).toEqual(['Bramble', 'Daiquiri', 'Aviation']);
  });

  it('sorts newest first, without letter headings or the A–Z rail', async () => {
    const { user } = renderAt('/recipes', library);
    await user.click(await screen.findByRole('combobox', { name: 'Sort' }));
    await user.click(screen.getByRole('option', { name: 'Newest first' }));
    expect(rowNames()).toEqual(['Bramble', 'Daiquiri', 'Aviation']);
    expect(screen.queryByRole('heading', { level: 2, name: 'A' })).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Jump to letter' })).not.toBeInTheDocument();
  });

  it('jumps to a letter from the A–Z rail', async () => {
    const { scrolled, restore } = recordScrollIntoView();
    try {
      const { user } = renderAt('/recipes', library);
      const rail = await screen.findByRole('navigation', { name: 'Jump to letter' });
      await user.click(within(rail).getByRole('button', { name: 'Jump to D' }));
      expect(scrolled).toEqual(['D']);
      expect(within(rail).getByRole('button', { name: 'Jump to D' })).toHaveAttribute('aria-current', 'true');
    } finally {
      restore();
    }
  });

  it('moves the A–Z highlight to the first letter shown when a filter removes the current one', async () => {
    const { restore } = recordScrollIntoView();
    try {
      const { user } = renderAt('/recipes', library);
      const rail = await screen.findByRole('navigation', { name: 'Jump to letter' });
      await user.click(within(rail).getByRole('button', { name: 'Jump to D' }));
      await user.click(screen.getByRole('combobox', { name: 'Filter by ingredient' }));
      await user.click(screen.getByRole('option', { name: /^Gin/ }));   // Aviation, Bramble: no D
      expect(within(rail).getByRole('button', { name: 'Jump to A' })).toHaveAttribute('aria-current', 'true');
    } finally {
      restore();
    }
  });

  it('puts the cursor in the search box on "/"', async () => {
    const { user } = renderAt('/recipes', library);
    const box = await screen.findByRole('searchbox', { name: 'Search recipes' });
    await user.keyboard('/');
    expect(box).toHaveFocus();
    expect(box).toHaveValue('');
  });

  it('says why the recipes could not be loaded', async () => {
    vi.mocked(api.fetchRecipes).mockRejectedValue(new Error('Failed to fetch recipes: 500'));
    renderAt('/recipes', library);
    expect(await screen.findByRole('alert')).toHaveTextContent('Failed to fetch recipes: 500');
  });
});

describe('an open recipe', () => {
  it('opens beside the list on desktop, which stays as it was', async () => {
    const { user } = renderAt('/recipes', library);
    await user.type(await screen.findByRole('searchbox', { name: 'Search recipes' }), 'a');
    await user.click(screen.getByRole('link', { name: /Daiquiri/ }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Daiquiri' })).toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Search recipes' })).toHaveValue('a');
    expect(screen.getByRole('link', { name: /Daiquiri/ })).toHaveAttribute('aria-current', 'page');
    // No way back needed: the list is right there.
    expect(screen.queryByRole('link', { name: '← Recipes' })).not.toBeInTheDocument();
  });

  it('shows amounts as fractions, stock for each ingredient, and the menus it is on', async () => {
    renderAt('/recipes/2', library);
    const card = await screen.findByRole('region', { name: 'Ingredients' });
    expect(within(card).getAllByRole('listitem')[1]).toHaveTextContent('¾ ozLime juiceIn stock');
    expect(screen.getByText('On 1 menu')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Friday Night' })).toHaveAttribute('href', '/menus/9');
  });

  it('marks an ingredient that has run out', async () => {
    renderAt('/recipes/1', library);
    const card = await screen.findByRole('region', { name: 'Ingredients' });
    expect(within(card).getAllByRole('listitem')[1]).toHaveTextContent('Crème de violetteOut');
  });

  it('opens at once from the list, without waiting for its own fetch', async () => {
    vi.mocked(api.fetchRecipe).mockReturnValue(new Promise(() => {}));   // never answers
    const { user } = renderAt('/recipes', library);
    await user.click(await screen.findByRole('link', { name: /Daiquiri/ }));
    expect(screen.getByRole('heading', { level: 1, name: 'Daiquiri' })).toBeInTheDocument();
    expect(screen.queryByText('Loading recipe…')).not.toBeInTheDocument();
  });

  it('returns from the editor to the same filtered list, scrolled where it was', async () => {
    asPhone();
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    vi.mocked(api.fetchIngredients).mockResolvedValue([]);
    const { user } = renderAt('/recipes?can=1', library);
    const row = await screen.findByRole('link', { name: /Daiquiri/ });
    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(480);   // scrolled down when it's opened
    await user.click(row);
    vi.mocked(Object.getOwnPropertyDescriptor(window, 'scrollY')!.get!).mockReturnValue(0);
    await user.click(await screen.findByRole('button', { name: 'Edit recipe' }));
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));
    await user.click(await screen.findByRole('link', { name: '← Recipes' }));

    expect(await screen.findByText('Showing 2 of 3')).toBeInTheDocument();
    expect(scrollTo).toHaveBeenLastCalledWith(0, 480);
  });

  it('keeps the recipe open and says so when deleting fails', async () => {
    vi.mocked(api.deleteRecipe).mockRejectedValue(new Error('Failed to delete recipe: 500'));
    const { user } = renderAt('/recipes/2', library);
    await user.click(await screen.findByRole('button', { name: 'Delete' }));
    await user.click(screen.getByRole('button', { name: 'Yes, delete' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Failed to delete recipe: 500');
    expect(rowNames()).toEqual(['Aviation', 'Bramble', 'Daiquiri']);
  });

  it('once deleted, leaves the list and closes', async () => {
    vi.mocked(api.deleteRecipe).mockResolvedValue();
    const { user } = renderAt('/recipes/2', library);
    await user.click(await screen.findByRole('button', { name: 'Delete' }));
    await user.click(screen.getByRole('button', { name: 'Yes, delete' }));

    expect(api.deleteRecipe).toHaveBeenCalledWith(2);
    expect(await screen.findByRole('heading', { name: 'Pick a recipe' })).toBeInTheDocument();
    expect(rowNames()).toEqual(['Aviation', 'Bramble']);
  });

  it('on a phone, replaces the list and has its own way back to the same list', async () => {
    asPhone();
    const { user } = renderAt('/recipes?can=1', library);
    await user.click(await screen.findByRole('link', { name: /Daiquiri/ }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Daiquiri' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Recipe list' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: '← Recipes' }));
    expect(await screen.findByText('Showing 2 of 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Can make now' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('on a phone, coming back scrolls the list to where it was', async () => {
    asPhone();
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    sessionStorage.setItem(SCROLL_KEY, '640');
    const { user } = renderAt('/recipes/2', library);
    await screen.findByRole('heading', { level: 1, name: 'Daiquiri' });
    await user.click(screen.getByRole('link', { name: '← Recipes' }));

    await screen.findByText('3 recipes');
    expect(scrollTo).toHaveBeenLastCalledWith(0, 640);
  });
});
