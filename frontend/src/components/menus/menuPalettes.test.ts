import { describe, expect, it } from 'vitest';
import { PALETTES, menuPalette, type MenuPalette } from './menuPalettes';

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5]
    .map(at => parseInt(hex.slice(at, at + 2), 16) / 255)
    .map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
};

describe.each(Object.entries<MenuPalette>(PALETTES))('the %s palette', (_name, p) => {
  it.each([
    ['text on the page', p.text, p.bg],
    ['text on a card', p.text, p.card],
    ['secondary text on the page', p.muted, p.bg],
    ['secondary text on a card', p.muted, p.card],
    ['the Order button', p.onAccent, p.accent],
  ])('is readable: %s', (_what, words, ground) => {
    expect(contrast(words, ground)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('menuPalette', () => {
  it('follows the top art, or the bottom art when the top is empty', () => {
    expect(menuPalette({ top_decoration: 'ghost', bottom_decoration: 'pumpkin' })).toBe(PALETTES.night);
    expect(menuPalette({ top_decoration: 'none', bottom_decoration: 'pumpkin' })).toBe(PALETTES.autumn);
    expect(menuPalette({ top_decoration: 'none', bottom_decoration: 'none' })).toBe(PALETTES.plain);
  });
});
