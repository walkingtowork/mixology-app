import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { checkPasswordReset } from '../../services/cocktailsApi';
import Button from '../ui/Button';
import LoadingSpinner from '../ui/LoadingSpinner';
import AuthPage from './AuthPage';
import NewPasswordFields from './NewPasswordFields';

/** Where a reset link lands: check the link, then set a new password and sign in. */
export default function ResetPasswordPage() {
  const { uid = '', token = '' } = useParams<{ uid: string; token: string }>();
  const { resetPassword } = useAuth();
  const [link, setLink] = useState<'checking' | 'ok' | string>('checking');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    checkPasswordReset(uid, token)
      .then(() => setLink('ok'))
      .catch(err => setLink(err instanceof Error ? err.message : "This reset link isn't valid."));
  }, [uid, token]);

  if (done) return <Navigate to="/" replace />;
  if (link === 'checking') return <AuthPage title="Reset your password"><LoadingSpinner label="Checking your link…" /></AuthPage>;

  if (link !== 'ok') {
    return (
      <AuthPage title="Reset your password">
        <p className="form-error" role="alert">{link}</p>
        <Link className="auth-link" to="/forgot-password">Get a new link</Link>
      </AuthPage>
    );
  }

  const ready = password && confirm === password;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    setSubmitting(true);
    setError(null);
    try {
      await resetPassword(uid, token, password);
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset your password.');
      setSubmitting(false);
    }
  };

  return (
    <AuthPage title="Reset your password" onSubmit={handleSubmit}>
      <p className="muted">Choose a new password. You'll be signed in with it.</p>
      <NewPasswordFields
        idPrefix="reset"
        label="New password"
        password={password}
        confirm={confirm}
        onPasswordChange={setPassword}
        onConfirmChange={setConfirm}
      />
      {error && <p className="form-error" role="alert">{error}</p>}
      <Button type="submit" variant="primary" disabled={submitting || !ready}>
        {submitting ? 'Saving…' : 'Set new password'}
      </Button>
    </AuthPage>
  );
}
