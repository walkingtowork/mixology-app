import { useRef, type KeyboardEvent } from 'react';
import './Tabs.css';

interface TabsProps<Id extends string> {
  tabs: readonly { id: Id; label: string }[];
  selected: Id;
  onSelect: (id: Id) => void;
  /** What the tabs are for, read by screen readers. */
  label: string;
  /** Starts the ids that tie the tabs to their panel: spread `tabPanel(name, selected)` on it. */
  name: string;
  /** `sm` fits five tabs across a phone. */
  size?: 'md' | 'sm';
}

/** A row of tabs, sharing one panel. The arrow keys move between them. */
export default function Tabs<Id extends string>({ tabs, selected, onSelect, label, name, size = 'md' }: TabsProps<Id>) {
  const row = useRef<HTMLDivElement>(null);

  const onKeyDown = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (tabs.findIndex(t => t.id === selected) + step + tabs.length) % tabs.length;
    onSelect(tabs[next].id);
    row.current?.querySelectorAll<HTMLElement>('[role="tab"]')[next].focus();
  };

  return (
    <div className={`tabs tabs--${size}`} role="tablist" aria-label={label} ref={row} onKeyDown={onKeyDown}>
      {tabs.map(t => (
        <button
          key={t.id}
          type="button"
          role="tab"
          id={`${name}-tab-${t.id}`}
          aria-selected={t.id === selected}
          aria-controls={`${name}-panel`}
          tabIndex={t.id === selected ? 0 : -1}
          onClick={() => onSelect(t.id)}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
