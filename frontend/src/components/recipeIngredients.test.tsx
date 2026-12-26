import { screen, within } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../services/cocktailsApi';
import type { Ingredient, LibraryRecipe } from '../types/cocktails';
import { renderAt } from '../test/render';
import RecipeForm from './RecipeForm';
import EditRecipeDrawer from './menus/EditRecipeDrawer';
import RecipeDrawer from './menus/RecipeDrawer';

vi.mock('../services/cocktailsApi');

// An ingredient goes in a recipe once. Every recipe form leaves the other rows' picks out of
// each row's choices, so nobody can pick one twice (the API refuses it as well).

const ingredient = (id: number, name: string): Ingredient =>
  ({ id, name, category: null, is_generic: false, stock_level: 100 });
const gin = ingredient(1, 'Gin');
const vermouth = ingredient(2, 'Vermouth');
const lemon = ingredient(3, 'Lemon Juice');

const martini = {
  id: 5,
  name: 'Martini',
  description: '',
  notes: '',
  garnish: '',
  glass: null,
  source_url: null,
  ingredients: [
    { id: 10, ingredient: gin, amount: 2, unit: 'oz' },
    { id: 11, ingredient: vermouth, amount: 0.5, unit: 'oz' },
  ],
  menus: [],
} as unknown as LibraryRecipe;

beforeEach(() => {
  vi.mocked(api.fetchIngredients).mockResolvedValue([gin, lemon, vermouth]);
  vi.mocked(api.fetchRecipe).mockResolvedValue(martini);
  vi.mocked(api.fetchRecipes).mockResolvedValue([martini]);
});

/** The ingredient names a row's dropdown offers, without the "Select ingredient…" prompt. */
function choices(select: HTMLElement) {
  return within(select).getAllByRole('option').map(o => o.textContent).slice(1);
}

describe('the recipe page form', () => {
  const renderEdit = () => renderAt(
    '/recipes/5/edit',
    <Routes><Route path="/recipes/:id/edit" element={<RecipeForm />} /></Routes>,
  );

  it("leaves each row's dropdown without the ingredients the other rows use", async () => {
    renderEdit();
    const first = await screen.findByRole('combobox', { name: 'Ingredient 1' });
    expect(choices(first)).toEqual(['Gin', 'Lemon Juice']);
    expect(choices(screen.getByRole('combobox', { name: 'Ingredient 2' }))).toEqual(['Lemon Juice', 'Vermouth']);
  });

  it('offers a new row only what the recipe does not have yet', async () => {
    const { user } = renderEdit();
    await screen.findByRole('combobox', { name: 'Ingredient 1' });
    await user.click(screen.getByRole('button', { name: '+ Add row' }));
    expect(choices(screen.getByRole('combobox', { name: 'Ingredient 3' }))).toEqual(['Lemon Juice']);
  });

  it('gives an ingredient back to the other rows once its row picks something else', async () => {
    const { user } = renderEdit();
    const first = await screen.findByRole('combobox', { name: 'Ingredient 1' });
    await user.selectOptions(first, 'Lemon Juice');
    expect(choices(screen.getByRole('combobox', { name: 'Ingredient 2' }))).toEqual(['Gin', 'Vermouth']);
  });
});

describe("the menu's recipe drawers", () => {
  it('leaves out what another row has picked, and will not offer to add it again', async () => {
    const { user } = renderAt('/', <RecipeDrawer menuId={3} onClose={vi.fn()} onAdded={vi.fn()} />);
    await user.click(await screen.findByRole('button', { name: 'New Recipe' }));

    await user.type(screen.getByRole('textbox', { name: 'Ingredient 1' }), 'Gi');
    await user.click(screen.getByText('Gin'));
    await user.type(screen.getAllByPlaceholderText('0.5')[0], '2');

    const second = screen.getByRole('textbox', { name: 'Ingredient 2' });
    await user.click(second);
    expect(screen.queryByText('Gin')).not.toBeInTheDocument();
    expect(screen.getByText('Lemon Juice')).toBeInTheDocument();

    await user.type(second, 'gin');
    expect(screen.getByText('Gin is already in this recipe')).toBeInTheDocument();
    expect(screen.queryByText(/\+ Add "/)).not.toBeInTheDocument();
  });

  it("does the same when editing a recipe from a menu", async () => {
    const { user } = renderAt('/', <EditRecipeDrawer recipe={martini} onClose={vi.fn()} onSaved={vi.fn()} />);
    const blank = await screen.findByRole('textbox', { name: 'Ingredient 3' });
    await user.click(blank);
    const offered = screen.getAllByRole('listitem').map(li => li.textContent);
    expect(offered).toEqual(['Lemon Juice']);
  });
});
