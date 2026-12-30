import { act, screen, waitFor } from '@testing-library/react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../../services/cocktailsApi';
import { renderAt } from '../../test/render';
import type { Ingredient, LibraryRecipe, VideoText } from '../../types/cocktails';
import RecipeEditor from './RecipeEditor';
import RecipeImport from './RecipeImport';
import { IMPORT_TEXT_KEY, IMPORT_VIDEO_KEY } from './recipeDraft';

vi.mock('../../services/cocktailsApi');

const LINK = 'https://youtu.be/HFjhSfW1kR0?si=abc';
const URL = 'https://www.youtube.com/watch?v=HFjhSfW1kR0';
const ONE = '-Recipe-\n2 oz gin\n1 oz lime cordial\n\nFollow me\nhttps://example.com/me';
const SEVERAL = 'GIMLET\n2 oz gin\n1 oz lime cordial\n\nMARTINI\n2 oz gin\n1 oz dry vermouth';

function Landed() {
  return <p>Landed on {useLocation().pathname}</p>;
}

const open = () => renderAt('/recipes/import', (
  <Routes>
    <Route path="/recipes/import" element={<RecipeImport />} />
    <Route path="/recipes/new" element={<RecipeEditor />} />
    <Route path="/recipes/:id" element={<Landed />} />
  </Routes>
));

const answer = (text: Partial<VideoText>) =>
  vi.mocked(api.readVideoLink).mockResolvedValue({ url: URL, title: 'How to Make a Gimlet', description: ONE, ...text });

/** Opens the link tab and asks for a link's recipes. */
async function readLink(link = LINK) {
  const r = open();
  await r.user.click(screen.getByRole('button', { name: 'Paste a link' }));
  await r.user.type(screen.getByLabelText('Link to a YouTube video'), link);
  await r.user.click(screen.getByRole('button', { name: 'Find recipes' }));
  return r;
}

beforeEach(() => {
  sessionStorage.clear();
  vi.mocked(api.fetchIngredients).mockResolvedValue([{ id: 1, name: 'Gin', category: null, is_generic: false, stock_level: 75 } as Ingredient]);
  vi.mocked(api.fetchRecipes).mockResolvedValue([]);
  vi.mocked(api.fetchCategories).mockResolvedValue([]);
  vi.mocked(api.createIngredient).mockImplementation(async name => ({ id: 50, name }) as Ingredient);
  vi.mocked(api.createRecipe).mockResolvedValue({ id: 9, name: 'Gimlet' } as LibraryRecipe);
});

describe('a link to a video', () => {
  it('opens its one drink, named by the title, and saves it with the video as source', async () => {
    answer({});
    const { user } = await readLink();
    expect(await screen.findByLabelText('Name')).toHaveValue('Gimlet');
    expect(api.readVideoLink).toHaveBeenCalledWith(LINK);
    expect(screen.getByRole('link', { name: 'How to Make a Gimlet' })).toHaveAttribute('href', URL);
    await user.click(await screen.findByRole('button', { name: 'Save Gimlet' }));
    await screen.findByText('Landed on /recipes/9');
    expect(api.createRecipe).toHaveBeenCalledWith(expect.objectContaining({ name: 'Gimlet', source_url: URL, notes: null }));
    expect(sessionStorage.getItem(IMPORT_VIDEO_KEY)).toBeNull();
  });

  it('opens several as cards with none ticked, and saves only the ones chosen', async () => {
    answer({ title: '2 Gin Cocktails', description: SEVERAL });
    const { user } = await readLink();
    expect(await screen.findByText('0 of 2 ticked')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument();   // only Clear all, which asks
    await user.click(screen.getByRole('checkbox', { name: /Martini/ }));
    await user.click(screen.getByRole('button', { name: 'Save 1 recipe' }));
    await screen.findByRole('heading', { name: '1 recipe saved' });
    expect(api.createRecipe).toHaveBeenCalledTimes(1);
    expect(api.createRecipe).toHaveBeenCalledWith(expect.objectContaining({ name: 'Martini', source_url: URL }));
    // Done with: neither the page nor a later visit holds on to the video
    expect(screen.queryByRole('link', { name: '2 Gin Cocktails' })).not.toBeInTheDocument();
    expect(sessionStorage.getItem(IMPORT_TEXT_KEY)).toBeNull();
    expect(sessionStorage.getItem(IMPORT_VIDEO_KEY)).toBeNull();
  });

  it('says when no recipe is written there, and keeps the video for one pasted instead', async () => {
    answer({ description: '2 new videos every week' });
    const { user } = await readLink();
    expect(await screen.findByText(/no recipe written in its description/)).toBeInTheDocument();
    await user.click(screen.getByLabelText('Recipe text'));
    await user.paste('2 oz gin\n1 oz lime cordial');
    await user.click(await screen.findByRole('button', { name: 'Save Gimlet' }));
    await waitFor(() => expect(api.createRecipe).toHaveBeenCalledWith(expect.objectContaining({ source_url: URL })));
  });

  it('is read at once when pasted into the text box', async () => {
    answer({});
    const { user } = open();
    await user.click(await screen.findByLabelText('What you pasted'));
    await user.paste(LINK);
    expect(await screen.findByLabelText('Name')).toHaveValue('Gimlet');
    expect(api.readVideoLink).toHaveBeenCalledTimes(1);
  });

  it('is still the source after editing first, and after coming back', async () => {
    answer({});
    const { user, unmount } = await readLink();
    await screen.findByLabelText('Name');
    unmount();
    open();
    expect(await screen.findByRole('link', { name: 'How to Make a Gimlet' })).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Edit before saving' }));
    expect(await screen.findByDisplayValue(URL)).toBeInTheDocument();
  });

  it("is forgotten when something else is pasted over it", async () => {
    answer({});
    const { user } = await readLink();
    const box = await screen.findByLabelText('Recipe text');
    await user.tripleClick(box);
    await user.clear(box);
    await user.paste('Sour\n2 oz gin\n1 oz lemon juice');
    expect(screen.queryByRole('link', { name: 'How to Make a Gimlet' })).not.toBeInTheDocument();
    expect(await screen.findByLabelText('Name')).toHaveValue('Sour');
  });
});

describe('a link that can’t be read', () => {
  it('to anything but a video is refused without asking', async () => {
    await readLink('https://example.com/gimlet');
    expect(screen.getByRole('alert')).toHaveTextContent('isn’t a link to a YouTube video');
    expect(api.readVideoLink).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Paste the recipe instead' })).not.toBeInTheDocument();
  });

  it('says why, and offers the text box with the video kept', async () => {
    vi.mocked(api.readVideoLink).mockRejectedValue(new Error("Reading video links isn't set up yet."));
    const { user } = await readLink();
    expect(await screen.findByRole('alert')).toHaveTextContent("isn't set up yet");
    await user.click(screen.getByRole('button', { name: 'Paste the recipe instead' }));
    expect(screen.getByLabelText('Recipe text')).toHaveValue('');
    expect(screen.getByRole('link', { name: LINK })).toBeInTheDocument();
  });

  it('is dropped when the answer comes after leaving the tab', async () => {
    let resolve: (v: VideoText) => void = () => {};
    vi.mocked(api.readVideoLink).mockReturnValue(new Promise(r => { resolve = r; }));
    const { user } = await readLink();
    await user.click(screen.getByRole('button', { name: 'Paste text' }));
    await user.type(screen.getByLabelText('What you pasted'), 'mine');
    await act(async () => resolve({ url: URL, title: 'Late', description: ONE }));
    expect(screen.getByLabelText('What you pasted')).toHaveValue('mine');
  });
});
