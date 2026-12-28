import { useEffect, useState } from 'react';
import { PAGE_SCROLLER_ID, scrollPageTo } from '../../utils/pageScroll';
import NavIcon from './NavIcon';

/**
 * Back to the top of a long page, in the phone's top bar once you're about a screen down. Tapping
 * the clock does this in Safari, but only when the page itself scrolls (AppShell.css).
 */
export default function ToTop() {
  const [far, setFar] = useState(false);

  useEffect(() => {
    const scroller = document.getElementById(PAGE_SCROLLER_ID);
    if (!scroller) return;
    const onScroll = () => setFar(scroller.scrollTop > scroller.clientHeight);
    scroller.addEventListener('scroll', onScroll, { passive: true });
    return () => scroller.removeEventListener('scroll', onScroll);
  }, []);

  if (!far) return null;
  return (
    <button type="button" className="to-top" aria-label="Back to top" onClick={() => scrollPageTo(0)}>
      <NavIcon d="M10 16V4M5 9L10 4L15 9" />
    </button>
  );
}
