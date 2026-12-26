import { screen, within } from '@testing-library/react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../../services/cocktailsApi';
import { renderAt } from '../../test/render';
import type { Ingredient, IngredientCategory, LibraryRecipe } from '../../types/cocktails';
import RecipeEditor from './RecipeEditor';
import RecipeImport from './RecipeImport';
import { IMPORT_TEXT_KEY } from './recipeDraft';

vi.mock('../../services/cocktailsApi');

const ing = (id: number, name: string) => ({ id, name, category: null, is_generic: false, stock_level: 75 }) as Ingredient;
const bourbon = ing(1, 'Bourbon');
const lemon = ing(2, 'Lemon juice');
// Bourbon cream also matches "bourbon", so a row has something it could change to.
const BAR = [bourbon, lemon, ing(3, 'Bourbon cream')];
const amaro = { id: 7, name: 'Amaro', notes: null } as IngredientCategory;

const PAPER_PLANE = `PAPER PLANE
3/4 oz bourbon
3/4 oz Aperol
3/4 oz fresh lemon juice
Shake with ice and strain into a chilled coupe.`;

function Landed() {
  const { pathname, search } = useLocation();
  return <p>Landed on {pathname}{search}</p>;
}

const pages = (
  <Routes>
    <Route path="/recipes/import" element={<RecipeImport />} />
    <Route path="/recipes/new" element={<RecipeEditor />} />
    <Route path="/recipes/:id" element={<Landed />} />
  </Routes>
);

async function pasteIn(text: string, route = '/recipes/import') {
  const r = renderAt(route, pages);
  const box = await screen.findByLabelText('What you pasted');
  await r.user.click(box);
  await r.user.paste(text);
  return r;
}

const rowOf = (name: string) => screen.getByText(name, { selector: '.import-name-cell' }).closest('li')!;

beforeEach(() => {
  sessionStorage.clear();
  vi.mocked(api.fetchIngredients).mockResolvedValue(BAR);
  vi.mocked(api.fetchCategories).mockResolvedValue([amaro]);
  vi.mocked(api.createIngredient).mockImplementation(async name => ing(50, name));
  vi.mocked(api.createRecipe).mockResolvedValue({ id: 9 } as LibraryRecipe);
});

describe('reading a paste', () => {
  it('shows the name, glass, method and each ingredient with whether the bar has it', async () => {
    await pasteIn(PAPER_PLANE);
    expect(screen.getByLabelText('Name')).toHaveValue('Paper Plane');
    expect(screen.getByText(/read from “chilled coupe”/)).toBeInTheDocument();
    expect(screen.getByText('Shaken')).toBeInTheDocument();
    expect(within(rowOf('Bourbon')).getByText('In your bar')).toBeInTheDocument();
    expect(within(rowOf('Aperol')).getByText('New ingredient')).toBeInTheDocument();
    expect(within(rowOf('Lemon juice')).getByText('In your bar')).toBeInTheDocument();   // "fresh" is ignored
    expect(screen.getByText(/Aperol isn't in your bar yet/)).toHaveTextContent('marked as out of stock');
    expect(screen.getByRole('status')).toHaveTextContent('3 ingredients · 1 new');
  });

  it('marks a close match as such, and lets you choose a different one', async () => {
    const { user } = await pasteIn('Sour\n2 oz bourbon\n1 oz lemon');
    expect(within(rowOf('Lemon juice')).getByText('Matched “Lemon juice”')).toBeInTheDocument();
    expect(within(rowOf('Bourbon')).queryByRole('combobox')).not.toBeInTheDocument();   // nothing to change
    await user.click(screen.getByRole('combobox', { name: 'Ingredient for “1 oz lemon”' }));
    await user.click(screen.getByRole('option', { name: 'New: Lemon' }));
    expect(within(rowOf('Lemon')).getByText('New ingredient')).toBeInTheDocument();
  });

  it('says when nothing in the paste looks like an ingredient', async () => {
    await pasteIn('Just a note to self');
    expect(screen.getByText(/No ingredient lines found yet/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Save/ })).not.toBeInTheDocument();
  });

  it('starts fresh when the paste is cleared', async () => {
    const { user } = await pasteIn('Sour\n2 oz bourbon');
    await user.clear(screen.getByLabelText('Name'));
    await user.type(screen.getByLabelText('Name'), 'My Sour');
    await user.clear(screen.getByLabelText('What you pasted'));
    await user.paste('Gold Rush\n2 oz bourbon');
    expect(screen.getByLabelText('Name')).toHaveValue('Gold Rush');
  });

  it('keeps what was pasted when you leave and come back', async () => {
    const { unmount } = await pasteIn(PAPER_PLANE);
    unmount();
    renderAt('/recipes/import', pages);
    expect(await screen.findByLabelText('What you pasted')).toHaveValue(PAPER_PLANE);
  });
});

describe('saving straight from the paste', () => {
  it('creates new ingredients out of stock, in the category chosen, then the recipe', async () => {
    const { user } = await pasteIn(PAPER_PLANE, '/recipes/import?q=sour');
    await user.click(screen.getByRole('button', { name: 'Choose categories' }));
    await user.click(screen.getByRole('combobox', { name: 'Category for Aperol' }));
    await user.click(screen.getByRole('option', { name: 'Amaro' }));
    await user.click(screen.getByRole('button', { name: 'Save Paper Plane' }));

    expect(api.createIngredient).toHaveBeenCalledTimes(1);
    expect(api.createIngredient).toHaveBeenCalledWith('Aperol', { stock_level: 0, category_id: 7 });
    expect(api.createRecipe).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Paper Plane',
      glass: 'coupe',
      notes: 'Shake with ice and strain into a chilled coupe.',
      ingredients: [
        expect.objectContaining({ ingredient: bourbon, amount: 0.75, unit: 'oz' }),
        expect.objectContaining({ ingredient: expect.objectContaining({ name: 'Aperol' }), amount: 0.75, unit: 'oz' }),
        expect.objectContaining({ ingredient: lemon, amount: 0.75, unit: 'oz' }),
      ],
    }));
    expect(await screen.findByText('Landed on /recipes/9?q=sour')).toBeInTheDocument();
    expect(sessionStorage.getItem(IMPORT_TEXT_KEY)).toBeNull();
  });

  it("doesn't create a new ingredient twice when the recipe fails and is saved again", async () => {
    vi.mocked(api.createRecipe).mockRejectedValueOnce(new Error('Failed to create recipe: 500'));
    const { user } = await pasteIn(PAPER_PLANE);
    await user.click(screen.getByRole('button', { name: 'Save Paper Plane' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Failed to create recipe: 500');
    await user.click(screen.getByRole('button', { name: 'Save Paper Plane' }));
    expect(await screen.findByText(/Landed on \/recipes\/9/)).toBeInTheDocument();
    expect(api.createIngredient).toHaveBeenCalledTimes(1);
  });

  it('needs a name, and every line read in full', async () => {
    const { user } = await pasteIn('2 oz bourbon');
    await user.click(screen.getByRole('button', { name: 'Save recipe' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Give the recipe a name.');
    expect(screen.getByLabelText('Name')).toHaveFocus();

    await user.type(screen.getByLabelText('What you pasted'), '\n1 sugar cube');
    await user.type(screen.getByLabelText('Name'), 'Old Fashioned');
    expect(within(rowOf('1 sugar cube')).getByText('Check this line')).toBeInTheDocument();
    expect(rowOf('1 sugar cube')).not.toHaveTextContent(/^1\s*1 sugar/);   // the line once, not its amount again
    await user.click(screen.getByRole('button', { name: 'Save Old Fashioned' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Some lines need fixing first');
    expect(api.createRecipe).not.toHaveBeenCalled();
  });
});

describe('editing before saving', () => {
  it('opens the editor with everything read, the problem lines showing what to fix', async () => {
    const { user } = await pasteIn(`${PAPER_PLANE}\n1 sugar cube`);
    await user.click(screen.getByRole('button', { name: 'Edit before saving' }));

    expect(await screen.findByLabelText('Name', { selector: 'input' })).toHaveValue('Paper Plane');
    expect(screen.getByRole('radio', { name: 'Coupe' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('button', { name: 'Edit ¾ oz Bourbon' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit ¾ oz Aperol' })).toHaveTextContent('new');
    expect(screen.getByRole('button', { name: 'Edit 1 Sugar cube' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Add a unit after the amount');
    expect(screen.getByRole('link', { name: '‹ Back to what you pasted' })).toBeInTheDocument();
  });

  it('creates the new ingredients out of stock when the editor saves', async () => {
    const { user } = await pasteIn(PAPER_PLANE);
    await user.click(screen.getByRole('button', { name: 'Edit before saving' }));
    await user.click(await screen.findByRole('button', { name: /Save recipe/ }));
    expect(api.createIngredient).toHaveBeenCalledWith('Aperol', { stock_level: 0, category_id: null });
    expect(await screen.findByText(/Landed on \/recipes\/9/)).toBeInTheDocument();
    expect(sessionStorage.getItem(IMPORT_TEXT_KEY)).toBeNull();
  });
});
