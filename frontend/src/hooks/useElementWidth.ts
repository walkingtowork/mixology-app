import { useCallback, useState } from 'react';

/**
 * How wide an element is, in whole px, kept up to date as it changes. Give the returned ref to
 * the element. 0 until it's on the page, and where nothing is laid out (tests).
 */
export function useElementWidth<T extends HTMLElement>() {
  const [width, setWidth] = useState(0);
  // Runs before the first paint, so what depends on the width is never seen changing.
  const ref = useCallback((el: T | null) => {
    if (!el) return;
    const measure = () => setWidth(el.clientWidth);
    measure();
    if (typeof ResizeObserver !== 'function') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}
