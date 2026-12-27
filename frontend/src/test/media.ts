import { vi } from 'vitest';
import { PHONE_QUERY } from '../hooks/useMediaQuery';

/**
 * Lay the app out as on a phone (PHONE_QUERY matches). Undo with `vi.unstubAllGlobals()` in
 * an afterEach. Without it, jsdom has no matchMedia and every page lays out for desktop.
 */
export function asPhone() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === PHONE_QUERY,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}
