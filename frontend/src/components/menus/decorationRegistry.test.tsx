import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { DECORATIONS, selectableDecorations } from './decorationRegistry';
import { LOOK_GROUPS } from './looks';
import { DiscoBallArt } from './MenuDecorations';

describe('decorationRegistry', () => {
  it('offers everything drawn, and nothing that isn\'t', () => {
    expect(selectableDecorations()).toEqual(expect.arrayContaining(['none', 'ghost', 'acorn', 'snowman']));
    expect(selectableDecorations()).not.toContain('wheat');
  });

  it.each(LOOK_GROUPS.flatMap(group => group.looks).filter(look => look.name !== 'Plain'))(
    'the $name look uses art drawn for its corners', look => {
      expect(DECORATIONS[look.top_decoration].composedFor).toBe('top');
      expect(DECORATIONS[look.bottom_decoration].composedFor).toBe('bottom');
    },
  );

  it.each(selectableDecorations().filter(key => key !== 'none'))('%s draws an svg', key => {
    const { Art } = DECORATIONS[key];
    const { container } = render(Art ? <Art size={64} /> : null);
    expect(container.querySelector('svg')).not.toBeNull();
  });

  it('gives each disco ball its own outline when the same art appears twice', () => {
    // The picker shows every decoration once per slot; a shared id would cut both with one shape.
    const { container } = render(<><DiscoBallArt /><DiscoBallArt /></>);
    const ids = [...container.querySelectorAll('clipPath')].map(m => m.id);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
  });
});
