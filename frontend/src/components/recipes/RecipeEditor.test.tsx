import { screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../../services/cocktailsApi';
import { asPhone } from '../../test/media';
import { renderAt } from '../../test/render';
import type { Ingredient, LibraryRecipe } from '../../types/cocktails';
import { drinkVar } from '../../utils/drinkColors';
import RecipeEditor from './RecipeEditor';

vi.mock('../../services/cocktailsApi');

const ing = (id: number, name: string, stock_level = 75) => ({ id, name, category: null, is_generic: false, stock_level }) as Ingredient;
const gin = ing(1, 'Gin');
const vermouth = ing(2, 'Dry vermouth', 25);
const lime = ing(3, 'Lime juice');
const limeCordial = ing(4, 'Lime cordial');
const BAR = [gin, vermouth, lime, limeCordial];

const martini = {
  id: 5, name: 'Martini', description: '', notes: 'Stir.', garnish: 'Lemon twist', glass: 'martini', source_url: null,
  menus: [],
  ingredients: [
    { id: 10, ingredient: gin, amount: 2, unit: 'oz' },
    { id: 11, ingredient: vermouth, amount: 0.5, unit: 'oz' },
  ],
} as unknown as LibraryRecipe;

/** Where the editor went when it finished, and with what. */
function Landed() {
  const { pathname, search, state } = useLocation();
  return <p>Landed on {pathname}{search} {JSON.stringify(state)}</p>;
}

const editor = (
  <Routes>
    <Route path="/recipes/new" element={<RecipeEditor />} />
    <Route path="/recipes/:id/edit" element={<RecipeEditor />} />
    <Route path="/recipes/:id" element={<Landed />} />
    <Route path="/recipes" element={<Landed />} />
  </Routes>
);

/** Opens the glass or color picker on the drink beside the form. */
async function openPicker(user: UserEvent, which: 'Glass' | 'Color') {
  await user.click(await screen.findByRole('button', { name: new RegExp(`^${which}: `) }));
  return within(screen.getByRole('radiogroup', { name: which }));
}

const nextLine = () => screen.findByRole('textbox', { name: 'Next ingredient' });

beforeEach(() => {
  vi.mocked(api.fetchIngredients).mockResolvedValue(BAR);
  vi.mocked(api.fetchRecipe).mockResolvedValue(martini);
  vi.mocked(api.createRecipe).mockResolvedValue({ ...martini, id: 9 });
  vi.mocked(api.updateRecipe).mockResolvedValue(martini);
});

describe('typing ingredient lines', () => {
  it('reads a line as you type, and Enter turns it into a row and starts the next', async () => {
    const { user } = renderAt('/recipes/new', editor);
    await user.type(await nextLine(), '¾ oz lime');
    expect(screen.getByText('Reads as').parentElement).toHaveTextContent('Reads as¾ozLime juice ↵orLime cordial');
    await user.keyboard('{Enter}');

    expect(screen.getByRole('button', { name: 'Edit ¾ oz Lime juice' })).toHaveTextContent('¾ozLime juicein bar');
    expect(await nextLine()).toHaveFocus();
  });

  it.each(['.5oz lime juice', '0.5 oz lime juice'])('takes a decimal, and writes it as a fraction: %s', async line => {
    const { user } = renderAt('/recipes/new', editor);
    await user.type(await nextLine(), `${line}{Enter}`);
    expect(screen.getByRole('button', { name: 'Edit ½ oz Lime juice' })).toBeInTheDocument();
  });

  it('keeps every keystroke when typing straight on after Enter', async () => {
    const { user } = renderAt('/recipes/new', editor);
    await user.type(await nextLine(), '2 oz gin{Enter}¾ oz lime juice{Enter}½ oz dry');
    expect(screen.getByRole('button', { name: 'Edit 2 oz Gin' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit ¾ oz Lime juice' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Ingredient line' })).toHaveValue('½ oz dry');
  });

  it('chooses another match with the arrow keys, or by clicking it', async () => {
    const { user } = renderAt('/recipes/new', editor);
    await user.type(await nextLine(), '1 oz lime{ArrowDown}{Enter}');
    expect(screen.getByRole('button', { name: 'Edit 1 oz Lime cordial' })).toBeInTheDocument();

    await user.type(await nextLine(), '1 oz gi');
    await user.click(screen.getByRole('button', { name: '+ new "Gi"' }));
    expect(screen.getByText('Reads as').parentElement).toHaveTextContent('New ingredient: Gi ↵');
  });

  it('says what a line is missing, and keeps it to fix', async () => {
    const { user } = renderAt('/recipes/new', editor);
    await user.type(await screen.findByRole('textbox', { name: 'Next ingredient' }), '2 gin{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('Add a unit after the amount');
    expect(screen.getByRole('textbox', { name: 'Ingredient line' })).toHaveValue('2 gin');
  });

  it('refuses an ingredient the recipe already has', async () => {
    const { user } = renderAt('/recipes/5/edit', editor);
    await user.type(await nextLine(), '1 oz gin{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('Gin is already in this recipe.');
  });

  it('edits a row in place, and Escape puts it back', async () => {
    const { user } = renderAt('/recipes/5/edit', editor);
    await user.click(await screen.findByRole('button', { name: 'Edit 2 oz Gin' }));
    const line = screen.getByRole('textbox', { name: 'Ingredient line' });
    await user.clear(line);
    await user.type(line, '3 oz gin{Escape}');
    expect(screen.getByRole('button', { name: 'Edit 2 oz Gin' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Edit 2 oz Gin' }));
    await user.clear(screen.getByRole('textbox', { name: 'Ingredient line' }));
    await user.type(screen.getByRole('textbox', { name: 'Ingredient line' }), '2½ oz gin{Enter}');
    expect(screen.getByRole('button', { name: 'Edit 2½ oz Gin' })).toBeInTheDocument();
  });

  it('removes a row', async () => {
    const { user } = renderAt('/recipes/5/edit', editor);
    await user.click(await screen.findByRole('button', { name: 'Remove Dry vermouth' }));
    expect(screen.queryByRole('button', { name: /Dry vermouth/ })).not.toBeInTheDocument();
  });
});

describe('loading', () => {
  it("says so when the recipe can't be loaded, with a way back", async () => {
    vi.mocked(api.fetchRecipe).mockRejectedValue(new Error('Recipe not found'));
    renderAt('/recipes/99/edit?q=gin', editor);
    expect(await screen.findByRole('alert')).toHaveTextContent('Recipe not found');
    expect(screen.getByRole('link', { name: '← Recipes' })).toHaveAttribute('href', '/recipes?q=gin');
  });
});

describe('the drink beside the form', () => {
  const drink = () => screen.getByRole('region', { name: 'Your drink' });

  it('takes shape as the recipe is written', async () => {
    const { user } = renderAt('/recipes/new', editor);
    await user.type(await screen.findByLabelText('Name'), 'Gimlet');
    expect(drink()).toHaveTextContent('Gimlet');
    expect(drink()).toHaveTextContent('Color: Auto');
    expect(drink()).toHaveTextContent('It takes shape here as you write.');

    await user.type(await nextLine(), '2 oz gin{Enter}¾ oz lime juice');   // the line still being typed counts
    expect(within(drink()).getAllByRole('listitem', { hidden: true }).map(li => li.textContent)).toEqual(['2 ozGin', '¾ ozLime juice']);
    expect(screen.getByRole('button', { name: 'Glass: Coupe' })).toBeInTheDocument();

    await user.type(screen.getByLabelText('Method and notes'), 'Strain into a Nick and Nora.');
    expect(screen.getByRole('button', { name: 'Glass: Nick & Nora' })).toBeInTheDocument();
  });

  it('changes the glass with a radio group the arrow keys move through', async () => {
    const { user } = renderAt('/recipes/5/edit', editor);
    const group = await openPicker(user, 'Glass');
    const martiniTile = group.getByRole('radio', { name: 'Martini' });
    expect(martiniTile).toHaveAttribute('aria-checked', 'true');
    martiniTile.focus();
    await user.keyboard('{ArrowRight}');
    expect(group.getByRole('radio', { name: 'Coupe' })).toHaveAttribute('aria-checked', 'true');
    expect(group.getByRole('radio', { name: 'Coupe' })).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Glass: Coupe' })).toBeInTheDocument();
    await user.keyboard('{Home}');
    expect(group.getByRole('radio', { name: 'Auto' })).toHaveAttribute('aria-checked', 'true');
  });

  it('says which glass Auto is, and saves it as automatic', async () => {
    const { user } = renderAt('/recipes/5/edit', editor);
    await user.click((await openPicker(user, 'Glass')).getByRole('radio', { name: 'Auto' }));
    expect(screen.getByText(/^Auto goes by the name/)).toHaveTextContent('Martini.');
    await user.click(screen.getByRole('button', { name: /Save recipe/ }));
    expect(api.updateRecipe).toHaveBeenCalledWith(5, expect.objectContaining({ glass: null }));
  });

  it('shows one picker at a time, closed by its button, Escape, or going back to the form', async () => {
    const { user } = renderAt('/recipes/5/edit', editor);
    await openPicker(user, 'Glass');
    await openPicker(user, 'Color');
    expect(screen.queryByRole('radiogroup', { name: 'Glass' })).not.toBeInTheDocument();

    const button = screen.getByRole('button', { name: /^Color: / });
    await user.click(button);
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();

    const colors = await openPicker(user, 'Color');
    await user.click(colors.getByRole('radio', { name: 'Blue' }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
    expect(button).toHaveFocus();
    expect(button).toHaveAccessibleName('Color: Blue');

    await openPicker(user, 'Color');
    await user.click(screen.getByLabelText('Garnish'));
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
  });
});

describe('the garnish picture', () => {
  const picture = () => screen.findByRole('button', { name: /^Garnish picture: / });

  it('follows the garnish as it is written, and is saved as automatic', async () => {
    const { user } = renderAt('/recipes/5/edit', editor);
    expect(await picture()).toHaveAccessibleName('Garnish picture: Lemon peel');
    await user.clear(screen.getByLabelText('Garnish'));
    expect(await picture()).toHaveAccessibleName('Garnish picture: None');
    await user.type(screen.getByLabelText('Garnish'), 'Brandied cherry');
    expect(await picture()).toHaveAccessibleName('Garnish picture: Cherry');
    expect(screen.getByRole('region', { name: 'Your drink' }).innerHTML).toContain('--glass-cherry');

    await user.click(screen.getByRole('button', { name: /Save recipe/ }));
    expect(api.updateRecipe).toHaveBeenCalledWith(5, expect.objectContaining({ garnish: 'Brandied cherry', garnish_art: '' }));
  });

  it('can be chosen instead, even with no garnish written', async () => {
    vi.mocked(api.fetchRecipe).mockResolvedValue({ ...martini, garnish: null });
    const { user } = renderAt('/recipes/5/edit', editor);
    await user.click(await picture());
    expect(screen.getByText('Auto goes by the garnish you write. With none, the glass is plain.')).toBeInTheDocument();
    await user.click(within(screen.getByRole('radiogroup', { name: 'Garnish picture' })).getByRole('radio', { name: 'Olive' }));
    expect(await picture()).toHaveAccessibleName('Garnish picture: Olive');
    await user.click(screen.getByRole('button', { name: /Save recipe/ }));
    expect(api.updateRecipe).toHaveBeenCalledWith(5, expect.objectContaining({ garnish: null, garnish_art: 'olive' }));
  });

  it('keeps a chosen one when the words change, until Auto is picked', async () => {
    vi.mocked(api.fetchRecipe).mockResolvedValue({ ...martini, garnish_art: 'none' });
    const { user } = renderAt('/recipes/5/edit', editor);
    await user.type(await screen.findByLabelText('Garnish'), ', cherry');
    expect(await picture()).toHaveAccessibleName('Garnish picture: None');
    await user.click(await picture());
    await user.click(screen.getByRole('radio', { name: 'Auto' }));
    expect(await picture()).toHaveAccessibleName('Garnish picture: Lemon peel');
  });

  it('says so when there is no picture of what is written, and Escape closes the choice', async () => {
    vi.mocked(api.fetchRecipe).mockResolvedValue({ ...martini, garnish: 'Candied ginger' });
    const { user } = renderAt('/recipes/5/edit', editor);
    await user.click(await picture());
    expect(screen.getByText('Auto has no picture for that, so the glass is plain.')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
    expect(await picture()).toHaveFocus();
  });
});

describe('leaving with something unsaved', () => {
  const question = () => screen.findByRole('dialog', { name: 'Leave without saving?' });
  const typeName = async (user: UserEvent) => user.type(await screen.findByLabelText('Name'), ' 2');

  it.each(['link', 'button'] as const)('asks first, and stays with everything still there (the %s)', async role => {
    const { user } = renderAt('/recipes/5/edit?q=mar', editor);
    await typeName(user);
    await user.click(screen.getByRole(role, { name: role === 'link' ? /Back to the recipe/ : 'Cancel' }));
    await question();
    await user.click(screen.getByRole('button', { name: 'Keep editing' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveValue('Martini 2');
  });

  it('goes where you were going once you say so', async () => {
    const { user } = renderAt('/recipes/5/edit?q=mar', editor);
    await typeName(user);
    await user.click(screen.getByRole('link', { name: /Back to the recipe/ }));
    await question();
    await user.click(screen.getByRole('button', { name: 'Leave' }));
    expect(await screen.findByText(/Landed on \/recipes\/5\?q=mar/)).toBeInTheDocument();
    expect(api.updateRecipe).not.toHaveBeenCalled();
  });

  it.each(['before', 'after'])("doesn't ask with nothing to lose: %s a change is typed and undone", async when => {
    const { user } = renderAt('/recipes/5/edit', editor);
    await screen.findByLabelText('Name');
    if (when === 'after') { await typeName(user); await user.keyboard('{Backspace}{Backspace}'); }
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByText(/Landed on \/recipes\/5/)).toBeInTheDocument();
  });

  it("doesn't ask when it's saved", async () => {
    const { user } = renderAt('/recipes/5/edit', editor);
    await typeName(user);
    await user.click(screen.getByRole('button', { name: /Save recipe/ }));
    expect(await screen.findByText(/Landed on \/recipes\/5/)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('saving', () => {
  it('saves every field and returns to the recipe with the list it came from', async () => {
    const { user } = renderAt('/recipes/5/edit?q=gin', editor);
    await user.click((await openPicker(user, 'Glass')).getByRole('radio', { name: 'Coupe' }));
    await user.click(screen.getByRole('button', { name: /^More/ }));
    await user.type(screen.getByLabelText('Source'), 'https://example.com/martini');
    await user.click(screen.getByRole('button', { name: /Save recipe/ }));

    expect(api.updateRecipe).toHaveBeenCalledWith(5, expect.objectContaining({
      name: 'Martini', garnish: 'Lemon twist', glass: 'coupe', notes: 'Stir.',
      source_url: 'https://example.com/martini',
      ingredients: [
        expect.objectContaining({ ingredient: gin, amount: 2, unit: 'oz' }),
        expect.objectContaining({ ingredient: vermouth, amount: 0.5, unit: 'oz' }),
      ],
    }));
    expect(await screen.findByText('Landed on /recipes/5?q=gin {"backToList":true}')).toBeInTheDocument();
  });

  it('works out the color as the ingredients are typed, and saves it as automatic', async () => {
    const { user } = renderAt('/recipes/new', editor);
    await user.type(await screen.findByLabelText('Name'), 'Gimlet');
    await openPicker(user, 'Color');
    expect(screen.getByText('Auto goes by the ingredients, once there are some.')).toBeInTheDocument();
    await user.type(await nextLine(), '2 oz gin{Enter}');
    expect(screen.getByRole('button', { name: 'Color: Clear' })).toBeInTheDocument();
    await user.type(await nextLine(), '1 oz lime juice{Enter}');
    expect(screen.getByRole('button', { name: 'Color: Lime' })).toBeInTheDocument();
    // An ingredient the bar doesn't have yet counts too
    await user.type(await nextLine(), '1 oz Campari{Enter}');
    const glasses = await openPicker(user, 'Glass');
    expect(glasses.getByRole('radio', { name: 'Coupe' }).innerHTML).toContain(drinkVar('red'));
    await openPicker(user, 'Color');
    expect(screen.getByText('Auto goes by the ingredients: red.')).toBeInTheDocument();
    vi.mocked(api.createIngredient).mockResolvedValue(ing(20, 'Campari'));
    await user.click(screen.getByRole('button', { name: /Save recipe/ }));
    expect(api.createRecipe).toHaveBeenCalledWith(expect.objectContaining({ color: '' }));
  });

  it('saves a color chosen over it, or taken back', async () => {
    vi.mocked(api.fetchRecipe).mockResolvedValue({ ...martini, color: 'blue' });
    const { user } = renderAt('/recipes/5/edit', editor);
    const colors = await openPicker(user, 'Color');
    expect(colors.getByRole('radio', { name: 'Blue' })).toBeChecked();
    await user.click(colors.getByRole('radio', { name: 'Auto' }));
    await user.click(screen.getByRole('button', { name: /Save recipe/ }));
    expect(api.updateRecipe).toHaveBeenCalledWith(5, expect.objectContaining({ color: '' }));
  });

  it('creates a new ingredient typed on a line, then the recipe with it', async () => {
    vi.mocked(api.createIngredient).mockResolvedValue(ing(20, 'Yuzu juice'));
    const { user } = renderAt('/recipes/new', editor);
    await user.type(await screen.findByLabelText('Name'), 'Yuzu Sour');
    await user.type(await nextLine(), '1 oz Yuzu juice{Enter}');
    await user.click(screen.getByRole('button', { name: /Save recipe/ }));

    expect(api.createIngredient).toHaveBeenCalledWith('Yuzu juice', {});
    expect(api.createRecipe).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Yuzu Sour',
      ingredients: [expect.objectContaining({ ingredient: expect.objectContaining({ id: 20 }), amount: 1, unit: 'oz' })],
    }));
    expect(await screen.findByText(/Landed on \/recipes\/9/)).toBeInTheDocument();
  });

  it("doesn't create the new ingredient twice when the recipe fails and is saved again", async () => {
    vi.mocked(api.createIngredient).mockResolvedValue(ing(20, 'Yuzu juice'));
    vi.mocked(api.createRecipe).mockRejectedValueOnce(new Error('Failed to create recipe: 500'));
    const { user } = renderAt('/recipes/new', editor);
    await user.type(await screen.findByLabelText('Name'), 'Yuzu Sour');
    await user.type(await nextLine(), '1 oz Yuzu juice{Enter}');
    await user.click(screen.getByRole('button', { name: /Save recipe/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Failed to create recipe: 500');

    await user.click(screen.getByRole('button', { name: /Save recipe/ }));
    expect(await screen.findByText(/Landed on \/recipes\/9/)).toBeInTheDocument();
    expect(api.createIngredient).toHaveBeenCalledTimes(1);
  });

  it('refuses the same new ingredient on two lines, before creating anything', async () => {
    const { user } = renderAt('/recipes/new', editor);
    await user.type(await screen.findByLabelText('Name'), 'Yuzu Sour');
    await user.type(await nextLine(), '1 oz yuzu{Enter}½ oz Yuzu{Enter}');
    await user.click(screen.getByRole('button', { name: /Save recipe/ }));
    expect(screen.getByRole('alert')).toHaveTextContent('Yuzu is listed twice. Combine it into one line.');
    expect(api.createIngredient).not.toHaveBeenCalled();
  });

  it('saves once when ⌘↵ is pressed again while saving', async () => {
    let finish!: (r: LibraryRecipe) => void;
    vi.mocked(api.updateRecipe).mockReturnValue(new Promise(r => { finish = r; }));
    const { user } = renderAt('/recipes/5/edit', editor);
    await user.click(await screen.findByLabelText('Garnish'));
    await user.keyboard('{Meta>}{Enter}{/Meta}');
    await user.keyboard('{Meta>}{Enter}{/Meta}');
    finish(martini);
    expect(await screen.findByText(/Landed on \/recipes\/5/)).toBeInTheDocument();
    expect(api.updateRecipe).toHaveBeenCalledTimes(1);
  });

  it('needs a name and an ingredient, and says so', async () => {
    const { user } = renderAt('/recipes/new', editor);
    await user.click(await screen.findByRole('button', { name: /Save recipe/ }));
    expect(screen.getByText('Give the recipe a name.')).toBeInTheDocument();
    expect(screen.getByText('Add at least one ingredient.')).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveFocus();
    expect(api.createRecipe).not.toHaveBeenCalled();
  });

  it("won't save a line it can't read", async () => {
    const { user } = renderAt('/recipes/5/edit', editor);
    await user.type(await nextLine(), 'lime');
    await user.keyboard('{Control>}{Enter}{/Control}');
    expect(screen.getByRole('alert')).toHaveTextContent('Start with an amount and unit');
    expect(api.updateRecipe).not.toHaveBeenCalled();
  });

  it('saves with ⌘↵ or Ctrl+Enter from anywhere in the form', async () => {
    const { user } = renderAt('/recipes/5/edit', editor);
    await user.click(await screen.findByLabelText('Garnish'));
    await user.keyboard('{Meta>}{Enter}{/Meta}');
    expect(api.updateRecipe).toHaveBeenCalledTimes(1);
  });

  it('Cancel returns without saving', async () => {
    const { user } = renderAt('/recipes/5/edit?can=1', editor);
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(screen.getByText('Landed on /recipes/5?can=1 {"backToList":true}')).toBeInTheDocument();
    expect(api.updateRecipe).not.toHaveBeenCalled();
  });
});

describe('on a phone', () => {
  beforeEach(asPhone);
  afterEach(() => { vi.unstubAllGlobals(); });

  it('has every field, with only the description and source a tap away, and ends with Save', async () => {
    const { user } = renderAt('/recipes/new', editor);
    const name = await screen.findByLabelText('Name');
    expect(screen.queryByLabelText('Source')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^More/ }));
    const inOrder = [
      screen.getByRole('button', { name: 'Cancel' }), name, screen.getByRole('heading', { name: 'Ingredients' }),
      screen.getByLabelText('Method and notes'), screen.getByLabelText('Garnish'),
      screen.getByLabelText('Description for guests'), screen.getByLabelText('Source'), screen.getByRole('button', { name: /Save recipe/ }),
    ];
    inOrder.slice(1).forEach((el, i) =>
      expect(inOrder[i].compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy());
    expect(screen.getByRole('button', { name: /^Glass: / })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Color: / })).toBeInTheDocument();
  });

  it('keeps what was typed under More while it is folded away', async () => {
    const { user } = renderAt('/recipes/new', editor);
    const toggle = await screen.findByRole('button', { name: /^More/ });
    await user.click(toggle);
    await user.type(screen.getByLabelText('Description for guests'), 'Bright and sharp');
    await user.click(toggle);
    expect(screen.queryByLabelText('Description for guests')).not.toBeInTheDocument();
    await user.click(toggle);
    expect(screen.getByLabelText('Description for guests')).toHaveValue('Bright and sharp');
  });

  it('opens More for a recipe that has something in it', async () => {
    vi.mocked(api.fetchRecipe).mockResolvedValue({ ...martini, source_url: 'https://example.com/martini' });
    renderAt('/recipes/5/edit', editor);
    expect(await screen.findByLabelText('Source')).toHaveValue('https://example.com/martini');
  });

  it('goes up to the ingredients when they stop it saving', async () => {
    const { user } = renderAt('/recipes/new', editor);
    const box = await screen.findByRole('region', { name: 'Ingredients' });
    box.scrollIntoView = vi.fn();
    await user.type(screen.getByLabelText('Name'), 'Gimlet');
    await user.click(screen.getByRole('button', { name: /Save recipe/ }));
    expect(screen.getByRole('alert')).toHaveTextContent('Add at least one ingredient.');
    expect(box.scrollIntoView).toHaveBeenCalled();
    expect(api.createRecipe).not.toHaveBeenCalled();
  });
});
