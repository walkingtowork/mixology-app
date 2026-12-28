/*
 * What a page scrolls with. On a phone the app shell is locked to the screen and only its middle
 * scrolls (AppShell.css), so that is an element; everywhere else it's the window.
 */
export const PAGE_SCROLLER_ID = 'page-scroller';

const scroller = () => document.getElementById(PAGE_SCROLLER_ID);

export const pageScrollTop = () => scroller()?.scrollTop ?? window.scrollY;

export function scrollPageTo(top: number) {
  const el = scroller();
  if (!el) {
    window.scrollTo?.(0, top);
    return;
  }
  // A flick still coasting on iOS would carry on over the new position. Not being scrollable for
  // a frame stops it.
  el.style.overflowY = 'hidden';
  el.scrollTop = top;
  requestAnimationFrame(() => { el.style.overflowY = ''; });
}

function glide(page: HTMLElement, top: number) {
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  page.scrollTo?.({ top, behavior: still ? 'auto' : 'smooth' });
}

/** Glides a phone's page back to its start. */
export function glideToStart() {
  const page = scroller();
  if (page) glide(page, 0);
}

/** Glides a phone's page until `el` is just under the top bar. `from` is where `el` was on the
 *  screen before the page changed around it: it starts from there, so it doesn't jump first. */
export function glideToTop(el: Element, from?: number) {
  const page = scroller();
  if (!page) return;
  if (from !== undefined) page.scrollTop += el.getBoundingClientRect().top - from;
  const gap = 4;   // less than the space between cards, or the edge of the one above shows
  const top = page.scrollTop + el.getBoundingClientRect().top - page.getBoundingClientRect().top - gap;
  glide(page, top);
}

/** Scrolls to `top` once the page is long enough, as one still loading isn't. Gives up after two
 *  seconds, or as soon as the person does something. Returns a way to stop it. */
export function settlePageAt(top: number): () => void {
  const until = performance.now() + 2000;
  let frame = 0;
  const stop = () => {
    cancelAnimationFrame(frame);
    for (const event of ['pointerdown', 'wheel', 'keydown']) window.removeEventListener(event, stop);
  };
  const attempt = () => {
    if (Math.abs(pageScrollTop() - top) > 1 && performance.now() < until) {
      scrollPageTo(top);
      frame = requestAnimationFrame(attempt);
    } else stop();
  };
  for (const event of ['pointerdown', 'wheel', 'keydown']) window.addEventListener(event, stop);
  attempt();
  return stop;
}
