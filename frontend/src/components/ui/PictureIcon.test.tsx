import { describe, expect, it } from 'vitest';
import { renderAt } from '../../test/render';
import { PICTURES } from '../../types/cocktails';
import PictureIcon from './PictureIcon';

describe('PictureIcon', () => {
  it.each(PICTURES)('draws the $label', ({ value }) => {
    const { container } = renderAt('/', <PictureIcon picture={value} size={40} />);
    expect(container.querySelector('svg')?.childElementCount).toBeGreaterThan(0);
  });
});
