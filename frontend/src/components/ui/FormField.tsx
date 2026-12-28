import './FormField.css';

interface FormFieldProps {
  label: string;
  htmlFor: string;
  error?: string;
  /** The input, with the shared `form-input` class. */
  children: React.ReactNode;
}

/** A labelled input with room for what's wrong with it underneath. */
export default function FormField({ label, htmlFor, error, children }: FormFieldProps) {
  return (
    <div className={`field${error ? ' has-error' : ''}`}>
      <label className="form-label" htmlFor={htmlFor}>{label}</label>
      {children}
      {error && <span className="field-error">{error}</span>}
    </div>
  );
}
