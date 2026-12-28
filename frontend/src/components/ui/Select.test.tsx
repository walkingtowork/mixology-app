import { screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderAt } from '../../test/render';
import { recordScrollIntoView } from '../../test/scrollIntoView';
import Select from './Select';

type Unit = 'oz' | 'ml' | 'dash';
const UNITS = [
  { value: 'oz' as const, label: 'oz' },
  { value: 'ml' as const, label: 'ml', hint: 'millilitres' },
  { value: 'dash' as const, label: 'dash' },
];

function Harness({ onChange = vi.fn() }: { onChange?: (u: Unit) => void }) {
  const [unit, setUnit] = useState<Unit | ''>('oz');
  return (
    <>
      <Select label="Unit" value={unit} options={UNITS} onChange={u => { setUnit(u); onChange(u); }} />
      <p>Picked {unit}</p>
    </>
  );
}

describe('Select', () => {
  it('shows the current choice, and picks another with the mouse', async () => {
    const { user } = renderAt('/', <Harness />);
    const box = screen.getByRole('combobox', { name: 'Unit' });
    expect(box).toHaveTextContent('oz');
    expect(box).toHaveAttribute('aria-expanded', 'false');

    await user.click(box);
    expect(screen.getByRole('option', { name: 'oz' })).toHaveAttribute('aria-selected', 'true');
    await user.click(screen.getByRole('option', { name: /ml/ }));

    expect(screen.getByText('Picked ml')).toBeInTheDocument();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(box).toHaveFocus();
  });

  it('works from the keyboard: open, move, pick, and Escape to close', async () => {
    const onChange = vi.fn();
    const { user } = renderAt('/', <Harness onChange={onChange} />);
    screen.getByRole('combobox', { name: 'Unit' }).focus();

    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('listbox', { name: 'Unit' })).toBeInTheDocument();
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(onChange).toHaveBeenCalledWith('dash');

    await user.keyboard('{Enter}');
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('jumps to an option by its first letter', async () => {
    const onChange = vi.fn();
    const { user } = renderAt('/', <Harness onChange={onChange} />);
    screen.getByRole('combobox', { name: 'Unit' }).focus();
    await user.keyboard('{Enter}d{Enter}');
    expect(onChange).toHaveBeenCalledWith('dash');
  });

  it('closes when you click elsewhere, choosing nothing', async () => {
    const onChange = vi.fn();
    const { user } = renderAt('/', <Harness onChange={onChange} />);
    await user.click(screen.getByRole('combobox', { name: 'Unit' }));
    await user.click(screen.getByText('Picked oz'));
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('scrolls the highlighted option into view as the keys move through a long list', async () => {
    const { scrolled, restore } = recordScrollIntoView();
    try {
      const { user } = renderAt('/', <Harness />);
      screen.getByRole('combobox', { name: 'Unit' }).focus();
      await user.keyboard('{Enter}{End}');
      expect(scrolled.at(-1)).toBe('dash');
    } finally {
      restore();
    }
  });

  it('shows the placeholder when nothing is chosen', () => {
    renderAt('/', <Select label="Glass" value="" options={UNITS} onChange={vi.fn()} placeholder="No glass" />);
    expect(screen.getByRole('combobox', { name: 'Glass' })).toHaveTextContent('No glass');
  });

  it('opens upwards near the bottom of the window, where the list would be cut off below', async () => {
    const at = (top: number) => ({ top, bottom: top + 36 }) as DOMRect;
    const place = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(at(window.innerHeight - 60));
    const { user } = renderAt('/', <Harness />);
    const box = screen.getByRole('combobox', { name: 'Unit' });
    await user.click(box);
    expect(box.parentElement).toHaveClass('select--upwards');
    await user.click(box);
    place.mockReturnValue(at(40));
    await user.click(box);
    expect(box.parentElement).not.toHaveClass('select--upwards');
    place.mockRestore();
  });

  it('lines its list up on the right when it would run off the window', async () => {
    const at = (left: number) => ({ top: 40, bottom: 76, left }) as DOMRect;
    const place = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(at(window.innerWidth - 120));
    const { user } = renderAt('/', <Harness />);
    const box = screen.getByRole('combobox', { name: 'Unit' });
    await user.click(box);
    expect(box.parentElement).toHaveClass('select--align-end');
    await user.click(box);
    place.mockReturnValue(at(20));
    await user.click(box);
    expect(box.parentElement).not.toHaveClass('select--align-end');
    place.mockRestore();
  });
});
