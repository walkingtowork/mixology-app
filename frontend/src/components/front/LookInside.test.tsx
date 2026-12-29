import { screen, within } from '@testing-library/react';
import { useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { asPhone } from '../../test/media';
import { renderAt } from '../../test/render';
import LookInside from './LookInside';
import { DESKTOP_SCREENS, PHONE_SCREENS } from './screens';

afterEach(() => { vi.unstubAllGlobals(); });

const Address = () => <output>{useLocation().search}</output>;
const open = (search = '') => renderAt(`/look-inside${search}`, <><LookInside /><Address /></>);

describe('on a wide screen', () => {
  it('shows the screens one after another, each with its picture', () => {
    open();
    expect(screen.getAllByRole('heading', { level: 2 }).map(h => h.textContent)).toEqual(DESKTOP_SCREENS.map(s => s.title));
    expect(screen.getAllByRole('img').map(i => i.getAttribute('src'))).toEqual(DESKTOP_SCREENS.map(s => s.desktop));
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
  });

  it('leads to signing in and to the front page', () => {
    open();
    for (const link of screen.getAllByRole('link', { name: 'Sign in' })) expect(link).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: 'The Bar Cart' })).toHaveAttribute('href', '/');
  });
});

describe('on a phone', () => {
  /** The one screen showing: its tab, its words and its picture. */
  const expectShowing = (s: (typeof PHONE_SCREENS)[number]) => {
    expect(screen.getByRole('tab', { selected: true })).toHaveTextContent(s.label);
    const panel = within(screen.getByRole('tabpanel', { name: s.label }));
    expect(panel.getByRole('heading')).toHaveTextContent(s.title);
    expect(panel.getByRole('img')).toHaveAttribute('src', s.phone);
  };

  it('has a tab for each screen, showing one at a time', async () => {
    asPhone();
    const { user } = open();
    expect(screen.getAllByRole('tab').map(t => t.textContent)).toEqual(PHONE_SCREENS.map(s => s.label));
    expectShowing(PHONE_SCREENS[0]);
    for (const s of PHONE_SCREENS) {
      await user.click(screen.getByRole('tab', { name: s.label }));
      expectShowing(s);
    }
  });

  it('moves between tabs with the arrow keys, around the ends', async () => {
    asPhone();
    const { user } = open();
    await user.click(screen.getByRole('tab', { selected: true }));
    await user.keyboard('{ArrowLeft}');
    expectShowing(PHONE_SCREENS[PHONE_SCREENS.length - 1]);
    expect(screen.getByRole('tab', { selected: true })).toHaveFocus();
    await user.keyboard('{ArrowRight}{ArrowRight}');
    expectShowing(PHONE_SCREENS[1]);
  });

  it('keeps the tab in the address, and ignores one it does not know', async () => {
    asPhone();
    const { user, unmount } = open('?screen=nonsense');
    expectShowing(PHONE_SCREENS[0]);
    await user.click(screen.getByRole('tab', { name: PHONE_SCREENS[2].label }));
    const search = screen.getByRole('status').textContent!;
    unmount();
    open(search);
    expectShowing(PHONE_SCREENS[2]);
  });
});
