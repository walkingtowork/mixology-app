import './FormField.css';

interface FormFieldProps {
  label: string;
  htmlFor: string;
  error?: string;
  /** What to know before typing. The error takes its place. */
  hint?: string;
  /** The input, with the shared `form-input` class. */
  children: React.ReactNode;
}

/** A labelled input with room underneath for a hint, or what's wrong with it. */
export default function FormField({ label, htmlFor, error, hint, children }: FormFieldProps) {
  return (
    <div className={`field${error ? ' has-error' : ''}`}>
      <label className="form-label" htmlFor={htmlFor}>{label}</label>
      {children}
      {error ? <span className="field-error">{error}</span> : hint && <span className="field-hint muted">{hint}</span>}
    </div>
  );
}
