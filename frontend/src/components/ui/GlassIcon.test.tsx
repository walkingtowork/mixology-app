import { describe, expect, it } from 'vitest';
import { GARNISHES, GLASSES } from '../../types/cocktails';
import { renderAt } from '../../test/render';
import GlassIcon from './GlassIcon';

describe('GlassIcon', () => {
  it.each(GLASSES)('draws the $label, named on hover', ({ value, label }) => {
    const { container } = renderAt('/', <GlassIcon glass={value} />);
    const icon = container.firstElementChild;
    expect(icon).toHaveAttribute('title', label);
    expect(icon?.firstElementChild).not.toBeNull();
  });

  it('draws nothing without a glass', () => {
    const { container } = renderAt('/', <GlassIcon glass={null} />);
    expect(container).toBeEmptyDOMElement();
  });

  const drawing = (ui: React.ReactElement) => renderAt('/', ui).container.querySelector('svg')!.innerHTML;

  it.each(GLASSES)('draws every garnish differently on the $label, and none of them with a broken number', ({ value }) => {
    const drawings = GARNISHES.map(g => drawing(<GlassIcon glass={value} garnish={g.value} />));
    expect(new Set(drawings).size).toBe(GARNISHES.length);
    expect(drawings.join('')).not.toMatch(/NaN|undefined/);
  });

  it.each([['martini', 'olive'], ['coupe', 'cherry'], ['hurricane', 'pineapple']] as const)(
    'draws the %s alone with the same %s a drink has', (glass, garnish) => {
      expect(drawing(<GlassIcon glass={glass} />)).toBe(drawing(<GlassIcon glass={glass} garnish={garnish} />));
    },
  );

  it('has no garnish when a drink has none', () => {
    expect(drawing(<GlassIcon glass="coupe" garnish="none" />)).not.toContain('--glass-cherry');
    expect(drawing(<GlassIcon glass="martini" garnish="none" />)).not.toContain('--glass-garnish');
  });
});
