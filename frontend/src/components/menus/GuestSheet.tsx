import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';

/** A panel over the guest menu: up from the bottom on a phone, in the middle on anything wider.
 *  The page behind should be inert while it's open. */
export default function GuestSheet({ title, typing = false, onClose, children }: {
  title: string;
  /** Holds a text field, so it keeps clear of a phone's keyboard. */
  typing?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const titleId = useId();
  const box = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!box.current?.contains(document.activeElement)) box.current?.focus();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div className={`guest-sheet-backdrop${typing ? ' is-typing' : ''}`} onClick={onClose}>
      <section
        className="guest-sheet" role="dialog" aria-modal="true" aria-labelledby={titleId}
        ref={box} tabIndex={-1} onClick={e => e.stopPropagation()}
      >
        <header className="guest-sheet-head">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="guest-close" onClick={onClose} aria-label="Close">
            <svg viewBox="0 0 18 18" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <path d="M4 4L14 14M14 4L4 14" />
            </svg>
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}
