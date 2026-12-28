import { useState } from 'react';
import { Link } from 'react-router-dom';
import { requestPasswordReset } from '../../services/cocktailsApi';
import Button from '../ui/Button';
import FormField from '../ui/FormField';
import AuthPage from './AuthPage';

/** Ask for a password reset link, by email or (until email is switched on) by hand. */
export default function ForgotPasswordPage() {
  const [identifier, setIdentifier] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState<{ emailed: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      setSent(await requestPasswordReset(identifier.trim()));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send a reset link.');
    } finally {
      setSubmitting(false);
    }
  };

  if (sent) {
    return (
      <AuthPage title={sent.emailed ? 'Check your email' : 'Ask your host'}>
        {/* Worded the same whether or not an account matched, as the server's answer is. */}
        {sent.emailed ? (
          <p className="muted">
            If that matches an account, a reset link is on its way to its email address.
            It works once, for three days.
          </p>
        ) : (
          <p className="muted">
            Reset links aren't emailed yet. Ask whoever invited you to send you one.
            It works once, for three days.
          </p>
        )}
        <Link className="auth-link" to="/login">Back to sign in</Link>
      </AuthPage>
    );
  }

  return (
    <AuthPage title="Forgot your password?" onSubmit={handleSubmit}>
      <p className="muted">We'll make you a link to choose a new one.</p>
      <FormField label="Email or username" htmlFor="forgot-identifier">
        <input
          id="forgot-identifier"
          className="form-input"
          type="text"
          value={identifier}
          onChange={e => setIdentifier(e.target.value)}
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          autoFocus
        />
      </FormField>
      {error && <p className="form-error" role="alert">{error}</p>}
      <Button type="submit" variant="primary" disabled={submitting || !identifier.trim()}>
        {submitting ? 'Sending…' : 'Get a reset link'}
      </Button>
      <Link className="auth-link" to="/login">Back to sign in</Link>
    </AuthPage>
  );
}
