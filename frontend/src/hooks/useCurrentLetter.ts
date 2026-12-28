import { useState } from 'react';
import type { RefObject } from 'react';

/**
 * For a list under letter headings (`data-letter`, with ids `${idPrefix}-${letter}`): which
 * letter the list is scrolled to, and jumping to one. A filter can remove the letter last
 * scrolled to; then the first letter shown is current.
 */
export function useCurrentLetter(scroller: RefObject<HTMLElement | null>, letters: string[], idPrefix: string) {
  const [current, setCurrent] = useState<string | null>(null);
  const active = current && letters.includes(current) ? current : letters[0];

  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    let seen: string | null = null;
    for (const heading of el.querySelectorAll<HTMLElement>('[data-letter]')) {
      if (heading.offsetTop <= el.scrollTop + 8) seen = heading.dataset.letter ?? null;
    }
    setCurrent(seen);
  };

  const jumpTo = (letter: string) => {
    document.getElementById(`${idPrefix}-${letter}`)?.scrollIntoView?.({ block: 'start' });
    setCurrent(letter);
  };

  return { active, onScroll, jumpTo };
}
