import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../App';
import * as api from '../../services/cocktailsApi';
import { user } from '../../test/fixtures';
import { renderAt } from '../../test/render';
import { PICTURES } from '../../types/cocktails';
import { drinkVar } from '../../utils/drinkColors';

vi.mock('../../services/cocktailsApi');

const me = { ...user, fullname: 'Alex Lin' };

beforeEach(() => {
  vi.mocked(api.fetchSession).mockResolvedValue(me);
  vi.mocked(api.fetchRecipes).mockResolvedValue([]);
  vi.mocked(api.fetchIngredients).mockResolvedValue([]);
  vi.mocked(api.fetchCategories).mockResolvedValue([]);
  vi.mocked(api.fetchMenus).mockResolvedValue([]);
  vi.mocked(api.fetchOrders).mockResolvedValue([]);
});

const accountChip = () => screen.findByRole('button', { name: 'Account: walkingtowork' });

type U = ReturnType<typeof renderAt>['user'];

/** Opens a row and gives its form. */
async function change(u: U, what: string) {
  await u.click(await screen.findByRole('button', { name: `Change ${what}` }));
  return within(screen.getByRole('form', { name: `Change ${what}` }));
}
const saved = (text: string) => waitFor(() => (
  expect(screen.getAllByRole('status').map(s => s.textContent)).toContain(text)
));

describe('the account page', () => {
  it('is reached from the account menu', async () => {
    const { user: u } = renderAt('/', <App />);
    await u.click(await accountChip());
    await u.click(screen.getByRole('menuitem', { name: 'Your account' }));
    expect(await screen.findByRole('heading', { name: 'Your account' })).toBeInTheDocument();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it("shows what's set, with every form closed and no way to change the username", async () => {
    renderAt('/account', <App />);
    const you = within(await screen.findByRole('region', { name: 'You' }));
    expect(you.getByText('Alex Lin')).toBeInTheDocument();
    expect(you.getByText('walkingtowork')).toBeInTheDocument();
    expect(you.getByText("Can't be changed")).toBeInTheDocument();
    expect(screen.getByText('host@example.com')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Change username' })).not.toBeInTheDocument();
    expect(screen.queryByRole('form')).not.toBeInTheDocument();
  });

  it('says when there is no full name yet', async () => {
    vi.mocked(api.fetchSession).mockResolvedValue({ ...me, fullname: '' });
    renderAt('/account', <App />);
    expect(await screen.findByText('Not set')).toBeInTheDocument();
  });

  it('logs out', async () => {
    vi.mocked(api.logout).mockResolvedValue();
    const { user: u } = renderAt('/account', <App />);
    await u.click(await screen.findByRole('button', { name: 'Log out' }));
    expect(api.logout).toHaveBeenCalled();
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
  });
});

describe('changing a row', () => {
  it('saves a new name, closes the row, and hands the focus back to it', async () => {
    vi.mocked(api.updateProfile).mockResolvedValue({ ...me, fullname: 'Alex L' });
    const { user: u } = renderAt('/account', <App />);
    const form = await change(u, 'full name');
    const name = form.getByLabelText('Full name');
    expect(name).toHaveFocus();
    expect(form.getByRole('button', { name: 'Save' })).toBeDisabled();
    await u.clear(name);
    await u.type(name, ' Alex L {Enter}');

    expect(api.updateProfile).toHaveBeenCalledWith({ fullname: 'Alex L' });
    await saved('Saved');
    expect(screen.getByText('Alex L')).toBeInTheDocument();
    expect(screen.queryByRole('form')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Change full name' })).toHaveFocus();
  });

  it('saves a glass as the picture, and the account button shows it', async () => {
    vi.mocked(api.updateProfile).mockResolvedValue({ ...me, avatar_glass: 'coupe' });
    const { user: u } = renderAt('/account', <App />);
    const form = await change(u, 'picture');
    expect(form.getByRole('radio', { name: 'Initial' })).toBeChecked();
    await u.click(form.getByRole('radio', { name: 'Coupe' }));
    await u.click(form.getByRole('button', { name: 'Save' }));

    expect(api.updateProfile).toHaveBeenCalledWith({ avatar_glass: 'coupe', avatar_color: '' });
    await saved('Saved');
    expect(within(await accountChip()).queryByText('W')).not.toBeInTheDocument();
  });

  it('saves a color on its own, and the picture takes it', async () => {
    vi.mocked(api.fetchSession).mockResolvedValue({ ...me, avatar_glass: 'coupe' });
    vi.mocked(api.updateProfile).mockResolvedValue({ ...me, avatar_glass: 'coupe', avatar_color: 'blue' });
    const { user: u } = renderAt('/account', <App />);
    const form = await change(u, 'picture');
    expect(form.getByRole('radio', { name: 'Original' })).toBeChecked();
    await u.click(form.getByRole('radio', { name: 'Blue' }));
    expect(form.getByRole('radio', { name: 'Coupe' }).innerHTML).toContain(drinkVar('blue'));
    await u.click(form.getByRole('button', { name: 'Save' }));

    expect(api.updateProfile).toHaveBeenCalledWith({ avatar_glass: 'coupe', avatar_color: 'blue' });
    await saved('Saved');
    expect((await accountChip()).innerHTML).toContain(drinkVar('blue'));
  });

  it('lists the glasses first and the initial last', async () => {
    const { user: u } = renderAt('/account', <App />);
    const form = await change(u, 'picture');
    const pictures = within(form.getByRole('radiogroup', { name: 'Your picture' })).getAllByRole('radio');
    expect(pictures.map(p => p.textContent?.replace(/^W(?=Initial)/, ''))).toEqual([...PICTURES.map(p => p.label), 'Initial']);
  });

  it('offers the bar carts and the shaker as pictures too', async () => {
    vi.mocked(api.updateProfile).mockResolvedValue({ ...me, avatar_glass: 'cart_trolley' });
    const { user: u } = renderAt('/account', <App />);
    const form = await change(u, 'picture');
    expect(within(form.getByRole('radiogroup', { name: 'Your picture' })).getAllByRole('radio')).toHaveLength(PICTURES.length + 1);   // and the initial
    await u.click(form.getByRole('radio', { name: 'Bar Cart' }));
    await u.click(form.getByRole('button', { name: 'Save' }));
    expect(api.updateProfile).toHaveBeenCalledWith({ avatar_glass: 'cart_trolley', avatar_color: '' });
    await saved('Saved');
  });

  it('forgets what was typed when closed, and leaves other open rows alone', async () => {
    const { user: u } = renderAt('/account', <App />);
    const name = await change(u, 'full name');
    await u.type(name.getByLabelText('Full name'), 'x');
    const email = await change(u, 'email');
    await u.type(email.getByLabelText('New email'), 'new@');
    expect(name.getByLabelText('Full name')).toHaveValue('Alex Linx');

    await u.click(screen.getByRole('button', { name: 'Close email' }));
    expect((await change(u, 'email')).getByLabelText('New email')).toHaveValue('');
    expect(name.getByLabelText('Full name')).toHaveValue('Alex Linx');
  });

  it("can't be closed mid-save, so a refusal is always seen", async () => {
    let refuse: (reason: Error) => void = () => {};
    vi.mocked(api.updateProfile).mockReturnValue(new Promise((_, reject) => { refuse = reject; }));
    const { user: u } = renderAt('/account', <App />);
    const form = await change(u, 'full name');
    await u.type(form.getByLabelText('Full name'), 'x{Enter}');
    await u.click(screen.getByRole('button', { name: 'Close full name' }));
    refuse(new Error('Too long.'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Too long.');
  });
});

describe('changing the email', () => {
  it('needs a different email and the current password', async () => {
    vi.mocked(api.updateProfile).mockResolvedValue({ ...me, email: 'new@example.com' });
    const { user: u } = renderAt('/account', <App />);
    const form = await change(u, 'email');
    const email = form.getByLabelText('New email');
    const save = form.getByRole('button', { name: 'Change email' });
    await u.type(form.getByLabelText('Current password'), 'correct-horse');
    expect(save).toBeDisabled();
    await u.type(email, 'host@example.com');
    expect(save).toBeDisabled();
    await u.clear(email);
    await u.type(email, 'new@example.com');
    await u.click(save);

    expect(api.updateProfile).toHaveBeenCalledWith({ email: 'new@example.com', current_password: 'correct-horse' });
    await saved('Email changed');
    expect(screen.getByText('new@example.com')).toBeInTheDocument();
  });

  it('shows why the server refused it, and keeps what was typed', async () => {
    vi.mocked(api.updateProfile).mockRejectedValue(new Error('That password is incorrect.'));
    const { user: u } = renderAt('/account', <App />);
    const form = await change(u, 'email');
    await u.type(form.getByLabelText('New email'), 'new@example.com');
    await u.type(form.getByLabelText('Current password'), 'wrong{Enter}');

    expect(await screen.findByRole('alert')).toHaveTextContent('That password is incorrect.');
    expect(form.getByLabelText('New email')).toHaveValue('new@example.com');
    expect(screen.getByText('host@example.com')).toBeInTheDocument();
  });
});

describe('changing the password', () => {
  async function fillIn(u: U, confirm = 'a-new-long-passphrase') {
    const form = await change(u, 'password');
    await u.type(form.getByLabelText('Current password'), 'correct-horse');
    await u.type(form.getByLabelText('New password'), 'a-new-long-passphrase');
    await u.type(form.getByLabelText('Confirm new password'), confirm);
    return form;
  }

  it('sends the current and new password, then says other devices were signed out', async () => {
    vi.mocked(api.changePassword).mockResolvedValue();
    const { user: u } = renderAt('/account', <App />);
    const form = await fillIn(u);
    await u.click(form.getByRole('button', { name: 'Change password' }));

    expect(api.changePassword).toHaveBeenCalledWith('correct-horse', 'a-new-long-passphrase');
    expect(await screen.findByText(/other devices have been signed out/)).toBeInTheDocument();
    expect(screen.queryByRole('form')).not.toBeInTheDocument();
  });

  it("won't submit until the new passwords match", async () => {
    const { user: u } = renderAt('/account', <App />);
    const form = await fillIn(u, 'something-else');
    expect(form.getByRole('button', { name: 'Change password' })).toBeDisabled();
    expect(form.getByText("The passwords don't match.")).toBeInTheDocument();
  });

  it('gives each password field its own Show/Hide button', async () => {
    const { user: u } = renderAt('/account', <App />);
    const form = await change(u, 'password');
    await u.click(form.getByRole('button', { name: 'Show confirm new password' }));
    expect(form.getByLabelText('Confirm new password')).toHaveAttribute('type', 'text');
    expect(form.getByLabelText('New password')).toHaveAttribute('type', 'password');
    expect(form.getByLabelText('Current password')).toHaveAttribute('type', 'password');
    await u.click(form.getByRole('button', { name: 'Hide confirm new password' }));
    expect(form.getByLabelText('Confirm new password')).toHaveAttribute('type', 'password');
  });

  it('shows a wrong current password, and stays signed in', async () => {
    vi.mocked(api.changePassword).mockRejectedValue(new Error('That password is incorrect.'));
    const { user: u } = renderAt('/account', <App />);
    const form = await fillIn(u);
    await u.click(form.getByRole('button', { name: 'Change password' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('That password is incorrect.');
    expect(await accountChip()).toBeInTheDocument();
  });
});
