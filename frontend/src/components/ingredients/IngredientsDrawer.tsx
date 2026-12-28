import { useEffect, useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { To } from 'react-router-dom';

interface Props {
  label: string;
  /** Which panel is open, so opening another moves focus to it. */
  openId: string;
  closeTo: To;
  children: ReactNode;
}

/**
 * A panel over the table, which stays usable beside it (not a modal). Opening moves focus
 * into the drawer; Escape from anywhere closes it, unless something took the key first (an
 * open picker, a rename, a confirm dialog); closing gives focus back to where it was, such
 * as the row's link.
 */
export default function IngredientsDrawer({ label, openId, closeTo, children }: Props) {
  const navigate = useNavigate();
  const box = useRef<HTMLElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);

  // Each newly opened panel starts at its top, with the focus in it. A panel that focuses a
  // field of its own (the name of a new ingredient) keeps that.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    el.scrollTop = 0;
    const active = document.activeElement;
    if (active instanceof HTMLElement && el.contains(active)) return;
    returnTo.current = active instanceof HTMLElement ? active : null;
    el.focus({ preventScroll: true });
  }, [openId]);

  useEffect(() => () => {
    if (returnTo.current?.isConnected) returnTo.current.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if ((e.target as HTMLElement).closest?.('[role="dialog"]')) return;
      navigate(closeTo, { state: { backToList: true } });
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [navigate, closeTo]);

  return (
    <aside className="ingredients-drawer" aria-label={label} ref={box} tabIndex={-1}>
      <Link to={closeTo} state={{ backToList: true }} className="ingredients-drawer-close" aria-label="Close">×</Link>
      {children}
    </aside>
  );
}
