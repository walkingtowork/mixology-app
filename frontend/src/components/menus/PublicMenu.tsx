import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { fetchPublicMenu } from '../../services/cocktailsApi';
import type { Menu, Order } from '../../types/cocktails';
import LoadingSpinner from '../ui/LoadingSpinner';
import { ORDERED_MS, orderStatus } from './guestOrders';
import GuestPage from './GuestPage';
import GuestSheet from './GuestSheet';
import { menuPalette, paletteStyle } from './menuPalettes';
import { useGuestOrders } from './useGuestOrders';
import './PublicMenu.css';

const GUEST_NAME_KEY = 'barCart_guestName';
/** As long as the server keeps (Order.guest_name). */
const NAME_LENGTH = 100;

/** What is open over the menu. Asking for a name remembers what to do once it has one. */
type Sheet = { kind: 'orders' } | { kind: 'name'; order?: number; backToOrders?: boolean };

/** The page behind a menu's share link: the menu in its own colours, and ordering from it. */
export default function PublicMenu() {
  const { shareToken = '' } = useParams<{ shareToken: string }>();
  const [menu, setMenu] = useState<Menu | null>(null);
  const [failed, setFailed] = useState<'missing' | 'offline' | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let ignore = false;
    fetchPublicMenu(shareToken)
      .then(loaded => { if (!ignore) setMenu(loaded); })
      .catch((err: unknown) => {
        if (!ignore) setFailed(err instanceof Error && err.message.endsWith('404') ? 'missing' : 'offline');
      });
    return () => { ignore = true; };
  }, [shareToken, attempt]);

  if (menu) return <OrderingMenu menu={menu} shareToken={shareToken} />;
  if (failed === 'missing') return <p className="public-menu-message">Menu not found.</p>;
  if (failed) {
    return (
      <div className="public-menu-message">
        <p>The menu didn’t load. Check your connection and try again.</p>
        <button type="button" className="btn btn-primary" onClick={() => { setFailed(null); setAttempt(a => a + 1); }}>
          Try again
        </button>
      </div>
    );
  }
  return <LoadingSpinner />;
}

function OrderingMenu({ menu, shareToken }: { menu: Menu; shareToken: string }) {
  const [guestName, setGuestName] = useState(() => localStorage.getItem(GUEST_NAME_KEY) || '');
  const { orders, place, cancel } = useGuestOrders(shareToken, guestName);
  const status = orderStatus(orders);

  const [sheet, setSheet] = useState<Sheet | null>(null);
  const closeSheet = useCallback(() => setSheet(null), []);
  // Each drink's button, while it isn't a plain "Order".
  const [buttons, setButtons] = useState<Record<number, 'sending' | 'ordered' | undefined>>({});
  const [error, setError] = useState<string | null>(null);

  // The browser's own edges (behind the status bar, past the ends of the page) match the menu.
  const ground = menuPalette(menu).bg;
  useEffect(() => {
    const theme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const before = theme?.content;
    document.body.style.backgroundColor = ground;
    if (theme) theme.content = ground;
    return () => {
      document.body.style.backgroundColor = '';
      if (theme && before !== undefined) theme.content = before;
    };
  }, [ground]);

  // The page is inert under a sheet and loses the focus, so give it back afterwards.
  const opener = useRef<Element | null>(null);
  useEffect(() => {
    if (!sheet && opener.current instanceof HTMLElement) opener.current.focus();
  }, [sheet]);
  const open = (next: Sheet) => {
    opener.current = document.activeElement;
    setError(null);
    setSheet(next);
  };

  // The error is a toast over the menu, so it clears itself rather than covering a drink.
  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setError(null), 6000);
    return () => clearTimeout(timer);
  }, [error]);

  const setButton = (recipeId: number, state?: 'sending' | 'ordered') => {
    setButtons(prev => ({ ...prev, [recipeId]: state }));
  };

  const placeOrder = async (recipeId: number, name: string) => {
    setError(null);
    setButton(recipeId, 'sending');
    try {
      await place(recipeId, name);
    } catch (err) {
      setButton(recipeId);
      setError(err instanceof Error ? err.message : 'Failed to place order');
      return;
    }
    // Then "Order" again: a second of the same drink, for a friend, is fine.
    setButton(recipeId, 'ordered');
    setTimeout(() => setButton(recipeId), ORDERED_MS);
  };

  const saveName = (name: string, asked: Extract<Sheet, { kind: 'name' }>) => {
    localStorage.setItem(GUEST_NAME_KEY, name);
    setGuestName(name);
    setSheet(asked.backToOrders ? { kind: 'orders' } : null);
    if (asked.order !== undefined) void placeOrder(asked.order, name);
  };

  return (
    <div className="public-menu" style={paletteStyle(menu)}>
      <div className={`public-menu-page${status ? ' has-bar' : ''}`} inert={sheet !== null}>
        <GuestPage
          menu={menu}
          guest={!menu.is_active ? <p className="guest-who">Not taking orders right now</p> : guestName && (
            <button type="button" className="guest-who" onClick={() => open({ kind: 'name' })}>
              <span className="guest-who-name">Ordering as {guestName}</span> · change
            </button>
          )}
          action={menu.is_active ? recipe => (
            <button
              type="button"
              className={`guest-order${buttons[recipe.id] === 'ordered' ? ' is-ordered' : ''}`}
              aria-label={`${buttons[recipe.id] === 'ordered' ? 'Ordered' : 'Order'} ${recipe.name}`}
              disabled={buttons[recipe.id] !== undefined}
              onClick={() => (guestName ? void placeOrder(recipe.id, guestName) : open({ kind: 'name', order: recipe.id }))}
            >
              {buttons[recipe.id] === 'ordered' ? <>Ordered<Countdown /></> : 'Order'}
            </button>
          ) : undefined}
        />
        <div className="guest-bar-place" role="status">
          {status && (
            <button type="button" className="guest-bar" onClick={() => open({ kind: 'orders' })}>
              <span className="guest-bar-words">{status}</span>
              <span className="guest-bar-arrow" aria-hidden="true">
                <svg viewBox="0 0 18 18" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                  <path d="M5 11L9 7L13 11" />
                </svg>
              </span>
            </button>
          )}
        </div>
      </div>

      {error && <p className={`guest-error${status ? ' has-bar' : ''}`} role="alert">{error}</p>}

      {sheet?.kind === 'name' && (
        <NameSheet name={guestName} onClose={closeSheet} onSave={name => saveName(name, sheet)} />
      )}
      {sheet?.kind === 'orders' && (
        <GuestSheet title="Your orders" onClose={closeSheet}>
          <p className="guest-sheet-who">
            <span>Ordering as <strong>{guestName}</strong></span>
            <button type="button" className="guest-link" onClick={() => setSheet({ kind: 'name', backToOrders: true })}>
              Change name
            </button>
          </p>
          {orders === null ? <LoadingSpinner /> : <OrderList orders={orders} onCancel={cancel} />}
        </GuestSheet>
      )}
    </div>
  );
}

/** The border of an "Ordered" button, draining clockwise from the top until it can be tapped again. */
function Countdown() {
  return (
    <svg className="guest-countdown" viewBox="0 0 92 44" preserveAspectRatio="none" aria-hidden="true">
      <path
        d="M46 1H70A21 21 0 0 1 70 43H22A21 21 0 0 1 22 1Z"
        pathLength={1}
        style={{ animationDuration: `${ORDERED_MS}ms` }}
      />
    </svg>
  );
}

function NameSheet({ name, onClose, onSave }: { name: string; onClose: () => void; onSave: (name: string) => void }) {
  const [typed, setTyped] = useState(name);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (typed.trim()) onSave(typed.trim());
  };
  return (
    <GuestSheet title={name ? 'Change your name' : 'What’s your name?'} typing onClose={onClose}>
      <form className="guest-name-form" onSubmit={submit}>
        <p>{name ? `Drinks you’ve already ordered stay under ${name}.` : 'So the bartender knows who to hand it to.'}</p>
        <input
          aria-label="Your name"
          value={typed}
          onChange={e => setTyped(e.target.value)}
          maxLength={NAME_LENGTH}
          autoComplete="given-name"
          enterKeyHint="done"
          autoFocus
        />
        <button type="submit" className="guest-order" disabled={!typed.trim()}>{name ? 'Save' : 'Order my drink'}</button>
      </form>
    </GuestSheet>
  );
}

function OrderList({ orders, onCancel }: { orders: Order[]; onCancel: (id: number) => Promise<void> }) {
  if (orders.length === 0) return <p className="guest-sheet-empty">No orders yet.</p>;
  return (
    <ul className="guest-orders" aria-label="Your orders">
      {/* Newest first: the drink they are waiting for is at the top. */}
      {[...orders].reverse().map(order => (
        <li key={order.id}>
          <div className="guest-orders-text">
            <strong>{order.recipe.name}</strong>
            <span>{order.is_fulfilled ? 'Served' : 'Making it'} · ordered {formatTime(order.created_at)}</span>
          </div>
          {!order.is_fulfilled && (
            <button type="button" className="guest-cancel" aria-label={`Cancel ${order.recipe.name}`} onClick={() => void onCancel(order.id)}>
              Cancel
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
}
