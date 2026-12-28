import type { Ref } from 'react';

interface Props {
  /** The accessible name, such as "Search recipes". */
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  /** Show the "/" hint while the box is empty (not on a phone, which has no keyboard). */
  slashHint?: boolean;
  inputRef?: Ref<HTMLInputElement>;
}

/** The long lists' search: a pill with a magnifier, and a "/" hint (see useSlashToSearch). */
export default function SearchBox({ label, placeholder, value, onChange, slashHint = false, inputRef }: Props) {
  return (
    <label className="library-search">
      <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
        <circle cx="9" cy="9" r="6" fill="none" stroke="currentColor" strokeWidth="2.2" />
        <path d="M14 14L18 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
      <input
        ref={inputRef}
        type="search"
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={e => onChange(e.target.value)}
      />
      {slashHint && !value && <kbd aria-hidden="true">/</kbd>}
    </label>
  );
}
