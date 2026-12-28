import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import './Select.css';

export interface SelectOption<T extends string> {
  value: T;
  label: string;
  /** Muted text on the right of the option, such as a category. */
  hint?: string;
  /** Something drawn before the label, such as a glass or a stock dot. */
  icon?: ReactNode;
}

interface SelectProps<T extends string> {
  /** The accessible name, shown by whatever labels it (`aria-labelledby`) or this. */
  label: string;
  value: T | '';
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  placeholder?: string;
  /** Where the field is invalid, shown in red. */
  invalid?: boolean;
  /** `sm` for a compact control in a toolbar, such as a sort. */
  size?: 'md' | 'sm';
  /** `chip` looks like the filter chips beside it: a pill, dark while something is picked. */
  variant?: 'field' | 'chip';
  /** Drawn at the start of the button, whatever is picked. */
  icon?: ReactNode;
  className?: string;
  id?: string;
}

/** Room the open list would like: its max-height in Select.css, plus the gap and a margin. */
const LIST_ROOM = 320;
const LIST_MARGIN = 20;
/** Width a list of long names can take. With less than this to the right, it lines up on the right. */
const LIST_WIDTH = 300;

/** What a list opened from `el` can be seen in: the window, less whatever it scrolls inside. */
function visibleSpan(el: Element) {
  let [top, bottom] = [0, window.innerHeight];
  for (let box = el.parentElement; box && box !== document.body; box = box.parentElement) {
    if (!/auto|scroll/.test(getComputedStyle(box).overflowY)) continue;
    const rect = box.getBoundingClientRect();
    [top, bottom] = [Math.max(top, rect.top), Math.min(bottom, rect.bottom)];
  }
  return { top, bottom };
}

/**
 * A styled replacement for a native <select>: a button that opens a listbox of options.
 * Keyboard: Enter, Space or ↓ opens it; ↑/↓, Home and End move; Enter or Space picks;
 * Escape closes; typing a letter jumps to the next option starting with it. The list opens
 * upwards when there's no room under the button, as in a bar at the bottom of the window.
 */
export default function Select<T extends string>({
  label, value, options, onChange, placeholder = 'Choose…', invalid, size = 'md', variant = 'field', icon, className = '', id,
}: SelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [upwards, setUpwards] = useState(false);
  const [room, setRoom] = useState(LIST_ROOM);
  const [alignEnd, setAlignEnd] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const autoId = useId();
  const listId = `${id ?? autoId}-list`;
  const selected = options.find(o => o.value === value);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  // Keep the highlighted option in view as the arrow keys move through a long list.
  useEffect(() => {
    if (!open) return;
    document.getElementById(`${listId}-${active}`)?.scrollIntoView?.({ block: 'nearest' });
  }, [open, active, listId]);

  const openList = () => {
    if (button.current) {
      const { top, bottom, left } = button.current.getBoundingClientRect();
      const span = visibleSpan(button.current);
      const [above, below] = [top - span.top, span.bottom - bottom];
      const up = below < LIST_ROOM && above > below;
      setUpwards(up);
      setRoom(Math.min(LIST_ROOM, up ? above : below));
      setAlignEnd(left + LIST_WIDTH > window.innerWidth);
    }
    setActive(Math.max(0, options.findIndex(o => o.value === value)));
    setOpen(true);
  };

  const pick = (option: SelectOption<T>) => {
    onChange(option.value);
    setOpen(false);
    button.current?.focus();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (!open) {
      if (['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(e.key)) {
        e.preventDefault();
        openList();
      }
      return;
    }
    const last = options.length - 1;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(last, a + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(0, a - 1)); }
    else if (e.key === 'Home') { e.preventDefault(); setActive(0); }
    else if (e.key === 'End') { e.preventDefault(); setActive(last); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (options[active]) pick(options[active]); }
    else if (e.key === 'Escape' || e.key === 'Tab') { if (e.key === 'Escape') e.preventDefault(); setOpen(false); }
    else if (e.key.length === 1) {
      const letter = e.key.toLowerCase();
      const after = [...options.slice(active + 1), ...options.slice(0, active + 1)];
      const hit = after.find(o => o.label.toLowerCase().startsWith(letter));
      if (hit) setActive(options.indexOf(hit));
    }
  };

  return (
    <div
      className={[
        'select', size === 'sm' && 'select--sm', variant === 'chip' && 'select--chip', variant === 'chip' && selected && 'select--picked',
        open && 'select--open', open && upwards && 'select--upwards', open && alignEnd && 'select--align-end', className,
      ].filter(Boolean).join(' ')}
      ref={root}
    >
      <button
        ref={button}
        id={id}
        type="button"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        aria-invalid={invalid || undefined}
        className={`select-button${invalid ? ' has-error' : ''}`}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onKeyDown}
      >
        {icon}
        {selected?.icon}
        <span className={selected ? 'select-value' : 'select-placeholder'}>{selected?.label ?? placeholder}</span>
        <svg className="select-chevron" width="12" height="12" viewBox="0 0 10 10" aria-hidden="true">
          <path d="M2 3.5L5 6.5L8 3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </button>
      {open && (
        <ul className="select-list" style={{ maxHeight: room - LIST_MARGIN }} role="listbox" id={listId} aria-label={label}>
          {options.map((option, i) => (
            <li
              key={option.value}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={option.value === value}
              className={`select-option${i === active ? ' is-active' : ''}`}
              onPointerEnter={() => setActive(i)}
              onClick={() => pick(option)}
            >
              {option.icon}
              <span className="select-option-label">{option.label}</span>
              {option.hint && <span className="select-option-hint">{option.hint}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
