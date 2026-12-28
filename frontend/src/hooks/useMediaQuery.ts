import { useSyncExternalStore } from 'react';

/** Whether a CSS media query matches now, updating when it changes. False where matchMedia is missing. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      if (typeof window.matchMedia !== 'function') return () => {};
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    () => typeof window.matchMedia === 'function' && window.matchMedia(query).matches,
    () => false,
  );
}

/** The phone layout: top bar and bottom tab bar instead of the sidebar. Matches App.css. */
export const PHONE_QUERY = '(max-width: 767px)';
