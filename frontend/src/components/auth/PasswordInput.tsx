import { useState } from 'react';
import './PasswordInput.css';

interface PasswordInputProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: 'current-password' | 'new-password';
  /** Names the field on the toggle, as in "Show new password", so each toggle is distinct. */
  label: string;
  autoFocus?: boolean;
}

/** A password field with its own Show/Hide button inside its right edge. */
export default function PasswordInput({ id, value, onChange, autoComplete, label, autoFocus }: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  const action = visible ? 'Hide' : 'Show';
  return (
    <div className="password-input">
      <input
        id={id}
        className="form-input"
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={e => onChange(e.target.value)}
        autoComplete={autoComplete}
        autoFocus={autoFocus}
      />
      <button
        type="button"
        className="password-toggle"
        onClick={() => setVisible(v => !v)}
        aria-label={`${action} ${label.toLowerCase()}`}
      >
        {action}
      </button>
    </div>
  );
}
