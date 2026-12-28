import { useLayoutEffect, useRef, useState } from 'react';
import { pageScrollTop, scrollPageTo } from '../utils/pageScroll';
import { useLocation, useNavigationType } from 'react-router-dom';

/**
 * Coming back to a list (Back, or a page's own "← back" link carrying `backToList`) returns
 * to where it was scrolled. Arriving fresh, from the nav, starts at the top.
 *
 * The list scrolls inside the returned element, or with the page when `onPage` (a phone,
 * or a page like the ingredient table that scrolls as a whole). `key` names the
 * sessionStorage slot, one per list.
 */
export function useRememberedScroll<T extends HTMLElement = HTMLDivElement>(key: string, ready: boolean, onPage: boolean) {
  const scroller = useRef<T>(null);
  const navigationType = useNavigationType();
  const { state } = useLocation();
  // How this visit to the list began. Fixed at arrival, so later filter changes (which
  // replace the address) don't count as coming back.
  const [returning] = useState(
    () => navigationType === 'POP' || (state as { backToList?: boolean } | null)?.backToList === true,
  );

  useLayoutEffect(() => {
    if (!ready) return;
    const el = scroller.current;
    const saved = Number(sessionStorage.getItem(key) ?? 0);
    if (returning && saved > 0) {
      if (onPage) scrollPageTo(saved);
      else el?.scrollTo?.({ top: saved });
    }
    return () => {
      sessionStorage.setItem(key, String(onPage ? pageScrollTop() : el?.scrollTop ?? 0));
    };
  }, [key, ready, onPage, returning]);

  return scroller;
}
