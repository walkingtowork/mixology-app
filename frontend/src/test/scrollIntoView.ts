/**
 * jsdom lays nothing out, so it has no Element.scrollIntoView. This installs one that records
 * the text of each element asked to scroll into view. Call `restore()` in a `finally`.
 */
export function recordScrollIntoView(): { scrolled: string[]; restore: () => void } {
  const scrolled: string[] = [];
  Element.prototype.scrollIntoView = function (this: Element) {
    scrolled.push(this.textContent ?? '');
  };
  return {
    scrolled,
    restore: () => { delete (Element.prototype as Partial<Element>).scrollIntoView; },
  };
}
