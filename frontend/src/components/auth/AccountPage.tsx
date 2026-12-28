import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { changePassword, updateProfile } from '../../services/cocktailsApi';
import { PICTURES, type User } from '../../types/cocktails';
import { pageScrollTop, scrollPageTo } from '../../utils/pageScroll';
import Button from '../ui/Button';
import ColorPicker from '../ui/ColorPicker';
import FormField from '../ui/FormField';
import GlassPicker from '../ui/GlassPicker';
import NewPasswordFields from './NewPasswordFields';
import PasswordInput from './PasswordInput';
import UserAvatar from './UserAvatar';
import './AccountPage.css';

/** What a row gives its form: `save` runs the request, then closes the row or shows why it failed. */
interface RowForm {
  saving: boolean;
  error: string | null;
  save: (request: () => Promise<void>) => void;
}

/** One line of the page: what it is, what it's set to, and a form that opens underneath to change it. */
function Row({ label, value, savedMessage, form }: {
  label: string;
  value: ReactNode;
  savedMessage: string;
  form: (row: RowForm) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  // The form that had the focus is gone once it saves.
  useEffect(() => {
    if (saved) toggle.current?.focus({ preventScroll: true });
  }, [saved]);

  // Opening brings the whole form into view, button included; closing goes back to where the page was.
  const row = useRef<HTMLLIElement>(null);
  useLayoutEffect(() => {
    if (!open) return;
    const before = pageScrollTop();
    row.current?.scrollIntoView?.({ block: 'nearest' });
    return () => scrollPageTo(before);
  }, [open]);

  const save = async (request: () => Promise<void>) => {
    setSaving(true);
    setError(null);
    try {
      await request();
      setSaved(true);
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save that.');
    } finally {
      setSaving(false);
    }
  };

  const onToggle = () => {
    if (saving) return;   // closing now would hide a refusal
    setOpen(!open);
    setSaved(false);
    setError(null);
  };

  const action = open ? 'Close' : 'Change';
  return (
    <li className="account-row" ref={row}>
      <span className="account-row-label">{label}</span>
      <span className="account-row-value">{value}</span>
      <button
        ref={toggle}
        type="button"
        className="link-button account-row-toggle"
        onClick={onToggle}
        aria-expanded={open}
        aria-label={`${action} ${label.toLowerCase()}`}
      >
        {action}
      </button>
      <p className="account-row-saved" role="status">{saved && savedMessage}</p>
      {open && <div className="account-row-form">{form({ saving, error, save })}</div>}
    </li>
  );
}

/** The form inside an open row. */
function RowFields({ name, submit, ready, row, request, children }: {
  /** Names the form for screen readers. */
  name: string;
  submit: string;
  ready: boolean;
  row: RowForm;
  request: () => Promise<void>;
  children: ReactNode;
}) {
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (ready && !row.saving) row.save(request);
  };
  return (
    <form className="account-form" aria-label={name} onSubmit={onSubmit}>
      {children}
      {row.error && <p className="form-error" role="alert">{row.error}</p>}
      <Button type="submit" variant="primary" disabled={!ready || row.saving}>
        {row.saving ? 'Saving…' : submit}
      </Button>
    </form>
  );
}

interface UserFormProps {
  user: User;
  row: RowForm;
}

function PictureForm({ user, row }: UserFormProps) {
  const { updateUser } = useAuth();
  const [glass, setGlass] = useState(user.avatar_glass);
  const [color, setColor] = useState(user.avatar_color);
  return (
    <RowFields
      name="Change picture" submit="Save" row={row}
      ready={glass !== user.avatar_glass || color !== user.avatar_color}
      request={async () => updateUser(await updateProfile({ avatar_glass: glass, avatar_color: color }))}
    >
      <GlassPicker
        label="Your picture" options={PICTURES} compact value={glass} onChange={setGlass} color={color}
        none={{ label: 'Initial', last: true, art: <UserAvatar user={{ ...user, avatar_glass: '', avatar_color: color }} size={40} /> }}
      />
      <ColorPicker label="Its color" none="Original" value={color} onChange={setColor} />
    </RowFields>
  );
}

function NameForm({ user, row }: UserFormProps) {
  const { updateUser } = useAuth();
  const [fullname, setFullname] = useState(user.fullname);
  return (
    <RowFields
      name="Change full name" submit="Save" row={row} ready={fullname.trim() !== user.fullname}
      request={async () => updateUser(await updateProfile({ fullname: fullname.trim() }))}
    >
      <FormField label="Full name" htmlFor="account-fullname">
        <input
          id="account-fullname"
          className="form-input"
          value={fullname}
          onChange={e => setFullname(e.target.value)}
          autoComplete="name"
          maxLength={150}
          autoFocus
        />
      </FormField>
    </RowFields>
  );
}

/** A new email needs the current password: it is how you sign in. */
function EmailForm({ user, row }: UserFormProps) {
  const { updateUser } = useAuth();
  const [email, setEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const wanted = email.trim();
  return (
    <RowFields
      name="Change email" submit="Change email" row={row}
      ready={wanted !== '' && wanted !== user.email && currentPassword !== ''}
      request={async () => updateUser(await updateProfile({ email: wanted, current_password: currentPassword }))}
    >
      <FormField label="New email" htmlFor="account-email">
        <input
          id="account-email"
          className="form-input"
          type="email"
          value={email}
          onChange={e => setEmail(e.target.value)}
          autoComplete="email"
          autoFocus
        />
      </FormField>
      <FormField label="Current password" htmlFor="account-email-password">
        <PasswordInput
          id="account-email-password"
          value={currentPassword}
          onChange={setCurrentPassword}
          autoComplete="current-password"
          label="Current password"
        />
      </FormField>
    </RowFields>
  );
}

function PasswordForm({ row }: { row: RowForm }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  return (
    <RowFields
      name="Change password" submit="Change password" row={row}
      ready={currentPassword !== '' && password !== '' && confirm === password}
      request={() => changePassword(currentPassword, password)}
    >
      <FormField label="Current password" htmlFor="account-current-password">
        <PasswordInput
          id="account-current-password"
          value={currentPassword}
          onChange={setCurrentPassword}
          autoComplete="current-password"
          label="Current password"
          autoFocus
        />
      </FormField>
      <NewPasswordFields
        idPrefix="account-new"
        label="New password"
        password={password}
        confirm={confirm}
        onPasswordChange={setPassword}
        onConfirmChange={setConfirm}
      />
    </RowFields>
  );
}

/** Your own account: a list of what's set, each line opening to change it. */
export default function AccountPage() {
  const { user, logout } = useAuth();
  // Only reachable through RequireAuth, so there is always a user.
  if (!user) return null;
  return (
    <div className="page account-page">
      <h1 className="page-title">Your account</h1>

      <section aria-labelledby="account-you">
        <h2 className="section-title" id="account-you">You</h2>
        <ul className="card account-rows">
          <Row
            label="Picture" value={<UserAvatar user={user} size={52} />} savedMessage="Saved"
            form={row => <PictureForm user={user} row={row} />}
          />
          <Row
            label="Full name" value={user.fullname || <span className="muted">Not set</span>} savedMessage="Saved"
            form={row => <NameForm user={user} row={row} />}
          />
          <li className="account-row">
            <span className="account-row-label">Username</span>
            <span className="account-row-value">{user.username}</span>
            <span className="muted account-row-fixed">Can't be changed</span>
          </li>
        </ul>
      </section>

      <section aria-labelledby="account-signing-in">
        <h2 className="section-title" id="account-signing-in">Signing in</h2>
        <ul className="card account-rows">
          <Row
            label="Email" value={user.email} savedMessage="Email changed"
            form={row => <EmailForm user={user} row={row} />}
          />
          <Row
            label="Password" value={<span aria-hidden="true">••••••••</span>}
            savedMessage="Password changed. You're still signed in here; any other devices have been signed out."
            form={row => <PasswordForm row={row} />}
          />
        </ul>
      </section>

      <Button onClick={logout}>Log out</Button>
    </div>
  );
}
