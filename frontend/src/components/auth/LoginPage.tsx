import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import Button from '../ui/Button';
import AuthPage from './AuthPage';
import FormField from '../ui/FormField';
import LoadingSpinner from '../ui/LoadingSpinner';
import PasswordInput from './PasswordInput';

export default function LoginPage() {
  const { user, loading, login } = useAuth();
  const location = useLocation();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (loading) return <LoadingSpinner />;
  if (user) {
    // Back to the page that sent them here, if a guard did.
    const from = (location.state as { from?: { pathname: string; search: string } } | null)?.from;
    return <Navigate to={from ? `${from.pathname}${from.search}` : '/'} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await login(identifier.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in.');
      setSubmitting(false);
    }
  };

  return (
    <AuthPage title="Sign in" onSubmit={handleSubmit}>
      <FormField label="Email or username" htmlFor="login-identifier">
        <input
          id="login-identifier"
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
      <FormField label="Password" htmlFor="login-password">
        <PasswordInput
          id="login-password"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
          label="Password"
        />
      </FormField>
      {error && <p className="form-error" role="alert">{error}</p>}
      <Button type="submit" variant="primary" disabled={submitting || !identifier.trim() || !password}>
        {submitting ? 'Signing in…' : 'Sign in'}
      </Button>
      <Link className="auth-link" to="/forgot-password">Forgot your password?</Link>
      <p className="muted">New here? Sign-up is coming soon. If you have an invite, open its link.</p>
    </AuthPage>
  );
}
