import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import { PHONE_QUERY, useMediaQuery } from '../../hooks/useMediaQuery';
import { pageScrollTop, scrollPageTo, settlePageAt } from '../../utils/pageScroll';
import { pageOf } from './pageOf';

/**
 * Where a page is scrolled when you arrive: at its top, or, with the browser's Back and Forward,
 * where you left it. A list also remembers its own place for the app's "← Recipes" links
 * (useRememberedScroll). Render it before the pages: effects run in order, so it notes the old
 * page's position before that page goes, and a list's own memory has the last word.
 */
export default function PageScroll() {
  const { key, pathname } = useLocation();
  const navigationType = useNavigationType();
  const phone = useMediaQuery(PHONE_QUERY);
  const positions = useRef(new Map<string, number>());
  const last = useRef(pathname);

  // Otherwise the browser also restores, against a page that may not have loaded.
  useEffect(() => { window.history.scrollRestoration = 'manual'; }, []);

  useLayoutEffect(() => {
    const seen = positions.current;
    const arrived = pageOf(last.current, phone) !== pageOf(pathname, phone);
    last.current = pathname;
    let stop: (() => void) | undefined;
    if (arrived) {
      const top = navigationType === 'POP' ? seen.get(key) ?? 0 : 0;
      if (top > 0) stop = settlePageAt(top);
      else scrollPageTo(0);
      if (phone) window.scrollTo?.(0, 0);
    }
    return () => {
      stop?.();
      seen.set(key, pageScrollTop());
    };
  }, [key, pathname, navigationType, phone]);

  // iOS pushes the whole window up for its keyboard and can leave it there. In the phone's app
  // shell the window itself never scrolls, so put it back.
  useEffect(() => {
    if (!phone) return;
    const onFocusOut = () => setTimeout(() => {
      const typing = document.activeElement?.matches('input, textarea');
      if (!typing && document.querySelector('.app--phone') && window.scrollY > 0) window.scrollTo?.(0, 0);
    }, 100);
    document.addEventListener('focusout', onFocusOut);
    return () => document.removeEventListener('focusout', onFocusOut);
  }, [phone]);

  return null;
}
