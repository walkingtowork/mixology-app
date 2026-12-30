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
  vi.mocked(api.fetchRecipes).mockResolvedValue([{ id: 4, name: 'Rum hot toddy' } as LibraryRecipe]);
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

    await user.type(screen.getByLabelText('What you pasted'), '\n2 gin');
    await user.type(screen.getByLabelText('Name'), 'Old Fashioned');
    expect(within(rowOf('2 gin')).getByText('Check this line')).toBeInTheDocument();
    expect(rowOf('2 gin')).not.toHaveTextContent(/^2\s*2 gin/);   // the line once, not its amount again
    await user.click(screen.getByRole('button', { name: 'Save Old Fashioned' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Some lines need fixing first');
    expect(api.createRecipe).not.toHaveBeenCalled();
  });
});

describe('editing before saving', () => {
  it('opens the editor with everything read, the problem lines showing what to fix', async () => {
    const { user } = await pasteIn(`${PAPER_PLANE}\n2 gin`);
    await user.click(screen.getByRole('button', { name: 'Edit before saving' }));

    expect(await screen.findByLabelText('Name', { selector: 'input' })).toHaveValue('Paper Plane');
    expect(screen.getByRole('button', { name: 'Glass: Coupe' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit ¾ oz Bourbon' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit ¾ oz Aperol' })).toHaveTextContent('new');
    expect(screen.getByRole('button', { name: 'Edit 2 Gin' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Add a unit after the amount');
    expect(screen.getByRole('link', { name: '‹ Back to what you pasted' })).toBeInTheDocument();
  });

  it("goes back to the paste without asking, unless it's been changed", async () => {
    const { user } = await pasteIn(PAPER_PLANE);
    await user.click(screen.getByRole('button', { name: 'Edit before saving' }));
    await user.click(await screen.findByRole('link', { name: '‹ Back to what you pasted' }));
    await user.click(await screen.findByRole('button', { name: 'Edit before saving' }));
    await user.type(await screen.findByLabelText('Name', { selector: 'input' }), '!');
    await user.click(screen.getByRole('link', { name: '‹ Back to what you pasted' }));
    expect(await screen.findByRole('dialog', { name: 'Leave without saving?' })).toBeInTheDocument();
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

describe('a paste with several drinks', () => {
  const SEVERAL = `Gold Rush
2 oz bourbon
3/4 oz Yellow Chartreuse

The Rum Hot Toddy
1 oz bourbon
1 oz Batavia Arrack

Colleen Bawn
1 oz bourbon
3/4 oz yellow chartreuse
1 whole egg`;
  const TYPO = `${SEVERAL}

Sloe Gin Sour
1 oz bourbon
12/ oz lemon juice`;

  const box = (name: string) => screen.findByRole('checkbox', { name });
  const card = async (name: string) => (await box(name)).closest('li')!;

  it('shows a card each with every ingredient, ticked unless you already have it', async () => {
    await pasteIn(SEVERAL);
    expect(await screen.findByText('3 drinks found')).toBeInTheDocument();
    expect(await box('Gold Rush')).toBeChecked();
    expect(await box('The Rum Hot Toddy')).not.toBeChecked();
    expect(within(await card('The Rum Hot Toddy')).getByText('You already have this')).toBeInTheDocument();
    const bawn = within(await card('Colleen Bawn'));
    expect(bawn.getByText(/^Egg/).closest('li')).toHaveTextContent(/^1Egg new$/);   // counted, with no unit shown
    expect(bawn.getByText('2 new')).toBeInTheDocument();
  });

  it('saves only the ticked ones, creating an ingredient they share once', async () => {
    const { user } = await pasteIn(SEVERAL);
    expect(await screen.findByText('2 new ingredients, added as out of stock')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save 2 recipes' }));

    expect(await screen.findByRole('heading', { name: '2 recipes saved' })).toHaveFocus();
    expect(vi.mocked(api.createIngredient).mock.calls).toEqual([
      ['Yellow Chartreuse', { stock_level: 0 }], ['Egg', { stock_level: 0 }],
    ]);
    expect(vi.mocked(api.createRecipe).mock.calls.map(([r]) => r.name)).toEqual(['Gold Rush', 'Colleen Bawn']);
    expect(vi.mocked(api.createRecipe).mock.calls[1][0].ingredients.at(-1)).toMatchObject({ amount: 1, unit: 'whole' });
    expect(sessionStorage.getItem(IMPORT_TEXT_KEY)).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Import more' }));
    expect(screen.getByLabelText('What you pasted')).toHaveValue('');
  });

  it('adds nothing for a drink that is unticked', async () => {
    const { user } = await pasteIn(SEVERAL);
    await user.click(await box('Colleen Bawn'));
    await user.click(screen.getByRole('button', { name: 'Save 1 recipe' }));
    await screen.findByRole('heading', { name: '1 recipe saved' });
    expect(api.createIngredient).toHaveBeenCalledTimes(1);
  });

  it('opens a ticked drink that needs fixing instead of saving, and saves once it is fixed', async () => {
    const { user } = await pasteIn(TYPO);
    await user.click(await screen.findByRole('button', { name: 'Save 3 recipes' }));
    expect(screen.getByText(/Sloe Gin Sour: Fix “12\/ oz lemon juice”/)).toBeInTheDocument();
    expect(api.createRecipe).not.toHaveBeenCalled();

    const sour = within(await card('Sloe Gin Sour'));
    await user.click(sour.getByRole('button', { name: /^Edit 12/ }));
    await user.clear(sour.getByLabelText('Ingredient line'));
    await user.type(sour.getByLabelText('Ingredient line'), '1/2 oz lemon juice{Enter}');
    await user.click(sour.getByRole('button', { name: 'Done with Sloe Gin Sour' }));
    expect(sour.queryByText('1 to check')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save 3 recipes' }));
    expect(await screen.findByRole('heading', { name: '3 recipes saved' })).toBeInTheDocument();
  });

  it('lets an unticked drink stay broken', async () => {
    const { user } = await pasteIn(TYPO);
    await user.click(await box('Sloe Gin Sour'));
    await user.click(screen.getByRole('button', { name: 'Save 2 recipes' }));
    expect(await screen.findByRole('heading', { name: '2 recipes saved' })).toBeInTheDocument();
  });

  it('carries on from where it stopped when a save fails, saving nothing twice', async () => {
    const { user } = await pasteIn(SEVERAL);
    const save = await screen.findByRole('button', { name: 'Save 2 recipes' });
    vi.mocked(api.createRecipe)
      .mockResolvedValueOnce({ id: 8, name: 'Gold Rush' } as LibraryRecipe)
      .mockRejectedValueOnce(new Error('Too many requests.'));
    await user.click(save);
    expect(await screen.findByRole('alert')).toHaveTextContent('Saved 1 of 2, then stopped. Too many requests.');
    expect(screen.queryByRole('checkbox', { name: 'Gold Rush' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Save 1 recipe' }));
    expect(await screen.findByRole('heading', { name: '2 recipes saved' })).toBeInTheDocument();
    expect(api.createIngredient).toHaveBeenCalledTimes(2);
    expect(api.createRecipe).toHaveBeenCalledTimes(3);
  });

  it('keeps what was ticked and fixed when you look at the paste again', async () => {
    const { user } = await pasteIn(SEVERAL);
    await user.click(await box('Gold Rush'));
    await user.click(screen.getByRole('button', { name: 'Edit pasted text' }));
    expect(screen.getByLabelText('What you pasted')).toHaveValue(SEVERAL);
    await user.click(screen.getByRole('button', { name: 'Review 3 drinks' }));
    expect(await box('Gold Rush')).not.toBeChecked();
  });

  it('warns before saving a second copy of one you have', async () => {
    const { user } = await pasteIn(SEVERAL);
    expect(await screen.findByText(/of 3 ticked/)).toBeInTheDocument();
    expect(screen.queryByText(/saving adds a second copy/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tick all' }));
    expect(screen.getByText('1 you already have: saving adds a second copy')).toBeInTheDocument();
  });

  it('clears everything, once you say so', async () => {
    const { user } = await pasteIn(SEVERAL);
    await user.click(await screen.findByRole('button', { name: 'Clear all' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await box('Gold Rush')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear all' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Clear all' }));
    expect(screen.getByLabelText('What you pasted')).toHaveValue('');
    expect(sessionStorage.getItem(IMPORT_TEXT_KEY)).toBeNull();
  });

  it('puts how to cut an ingredient in the notes, which can be changed before saving', async () => {
    const { user } = await pasteIn(`${SEVERAL}\n\nBlackberry Smash\n2 oz bourbon\n4 lemon slices cut in 1/2 (remove seeds)`);
    const smash = within(await card('Blackberry Smash'));
    expect(smash.getByText(/Lemon slices: cut in 1\/2, remove seeds/)).toBeInTheDocument();
    await user.click(smash.getByRole('button', { name: 'Edit Blackberry Smash' }));
    await user.type(smash.getByLabelText('Next ingredient'), '1/2 whole lime, sliced into 8ths{Enter}');
    expect(smash.getByLabelText('Method and notes')).toHaveValue('Lemon slices: cut in 1/2, remove seeds\nLime: sliced into 8ths');
    await user.type(smash.getByLabelText('Method and notes'), '\nShake hard.');
    await user.click(screen.getByRole('button', { name: 'Save 3 recipes' }));
    await screen.findByRole('heading', { name: '3 recipes saved' });
    const sent = vi.mocked(api.createRecipe).mock.calls.at(-1)![0];
    expect(sent.notes).toBe('Lemon slices: cut in 1/2, remove seeds\nLime: sliced into 8ths\nShake hard.');
    expect(sent.ingredients.slice(1)).toMatchObject([{ amount: 4, unit: 'whole' }, { amount: 0.5, unit: 'whole' }]);
  });

  it('keeps a bottle it matched to something broader in the notes, and lets you change your mind until you save', async () => {
    const { user } = await pasteIn(`${SEVERAL}\n\nBlackberry Smash\n2 oz Elijah Craig bourbon\n1 oz lemon juice\nShake.`);
    const smash = within(await card('Blackberry Smash'));
    await user.click(smash.getByRole('button', { name: 'Edit Blackberry Smash' }));
    const notes = smash.getByLabelText('Method and notes');
    expect(notes).toHaveValue('Bourbon: Elijah Craig bourbon\nShake.');

    // Clicking in and out settles on Bourbon, and the bottle can still be chosen after
    await user.click(smash.getByRole('button', { name: 'Edit 2 oz Bourbon' }));
    await user.click(notes);
    await user.click(smash.getByRole('button', { name: 'Edit 2 oz Bourbon' }));
    expect(smash.getByLabelText('Ingredient line')).toHaveValue('2 oz Bourbon');
    await user.click(smash.getByRole('button', { name: '+ new "Elijah Craig bourbon"' }));
    await user.click(notes);
    expect(smash.getByRole('button', { name: 'Edit 2 oz Elijah Craig bourbon' })).toBeInTheDocument();
    expect(notes).toHaveValue('Shake.');

    // and back, and forward again
    await user.click(smash.getByRole('button', { name: 'Edit 2 oz Elijah Craig bourbon' }));
    await user.click(smash.getByRole('button', { name: 'Bourbon' }));
    await user.click(notes);
    expect(notes).toHaveValue('Shake.\nBourbon: Elijah Craig bourbon');
    await user.click(smash.getByRole('button', { name: 'Edit 2 oz Bourbon' }));
    await user.click(smash.getByRole('button', { name: '+ new "Elijah Craig bourbon"' }));

    await user.click(screen.getByRole('button', { name: 'Save 3 recipes' }));
    await screen.findByRole('heading', { name: '3 recipes saved' });
    expect(api.createIngredient).toHaveBeenCalledWith('Elijah Craig bourbon', { stock_level: 0 });
    expect(vi.mocked(api.createRecipe).mock.calls.at(-1)![0].notes).toBe('Shake.');
  });

  it("still opens when it can't tell which drinks you have", async () => {
    vi.mocked(api.fetchRecipes).mockRejectedValue(new Error('500'));
    await pasteIn(SEVERAL);
    expect(await screen.findByText(/Couldn’t check which of these you already have/)).toBeInTheDocument();
    expect(await box('The Rum Hot Toddy')).toBeChecked();
  });
});
