import { useEffect, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { checkInvite } from '../../services/cocktailsApi';
import Button from '../ui/Button';
import FormField from '../ui/FormField';
import LoadingSpinner from '../ui/LoadingSpinner';
import AuthPage from './AuthPage';
import NewPasswordFields from './NewPasswordFields';

const GREETING = 'Welcome to The\u00a0Bar\u00a0Cart';   // the name stays on one line
const USERNAME_PATTERN = /^[A-Za-z0-9]+$/;

/** Where an invite link lands: check the invite, then create an account with it. */
export default function SignupPage() {
  const { token = '' } = useParams<{ token: string }>();
  const { user, loading, logout, signup } = useAuth();
  const [invite, setInvite] = useState<'checking' | 'ok' | string>('checking');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [joined, setJoined] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    checkInvite(token)
      .then(() => setInvite('ok'))
      .catch(err => setInvite(err instanceof Error ? err.message : 'This invite link isn\'t valid.'));
  }, [token]);

  if (joined) return <Navigate to="/" replace />;
  if (loading || invite === 'checking') {
    return (
      <AuthPage title="Create your account" greeting={GREETING}>
        <LoadingSpinner label="Checking your invite…" />
      </AuthPage>
    );
  }

  // Signing up here would replace the current session, and use up the invite for nothing.
  if (user) {
    return (
      <AuthPage title="You're already signed in" greeting={GREETING}>
        <p className="muted">
          You're signed in as <strong>{user.username}</strong>. Log out to use this invite.
        </p>
        <Button variant="primary" onClick={logout}>Log out</Button>
      </AuthPage>
    );
  }

  if (invite !== 'ok') {
    return (
      <AuthPage title="Create your account" greeting={GREETING}>
        <p className="form-error" role="alert">{invite}</p>
        <p className="muted">Ask whoever invited you for a new link.</p>
      </AuthPage>
    );
  }

  const usernameProblem = username && !USERNAME_PATTERN.test(username)
    ? 'Letters and numbers only.' : undefined;
  const ready = username && email.trim() && password && confirm === password && !usernameProblem;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    setSubmitting(true);
    setError(null);
    try {
      await signup(token, { username, email: email.trim(), password });
      setJoined(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create your account.');
      setSubmitting(false);
    }
  };

  return (
    <AuthPage title="Create your account" greeting={GREETING} onSubmit={handleSubmit}>
      <p className="muted">You've been invited. Pick a username and password to get started.</p>
      <FormField label="Username" htmlFor="signup-username" hint="Letters and numbers. It can't be changed later." error={usernameProblem}>
        <input
          id="signup-username"
          className="form-input"
          type="text"
          value={username}
          onChange={e => setUsername(e.target.value)}
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          autoFocus
        />
      </FormField>
      <FormField label="Email" htmlFor="signup-email">
        <input
          id="signup-email"
          className="form-input"
          type="email"
          value={email}
          onChange={e => setEmail(e.target.value)}
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
        />
      </FormField>
      <NewPasswordFields
        idPrefix="signup"
        password={password}
        confirm={confirm}
        onPasswordChange={setPassword}
        onConfirmChange={setConfirm}
      />
      {error && <p className="form-error" role="alert">{error}</p>}
      <Button type="submit" variant="primary" disabled={submitting || !ready}>
        {submitting ? 'Creating your account…' : 'Create account'}
      </Button>
    </AuthPage>
  );
}
