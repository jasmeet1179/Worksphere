import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../shared/apiClient.js';
import Logo from '../../shared/Logo.jsx';
import PasswordInput from '../../shared/PasswordInput.jsx';
import { Field, inputCls, btnPrimary } from '../../shared/Modal.jsx';

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      return setError('Password needs 8+ characters with a letter and a number');
    }
    if (password !== confirm) return setError('The passwords do not match');
    setBusy(true);
    setError('');
    try {
      await api('/auth/reset-password', { method: 'POST', body: { token, newPassword: password } });
      setDone(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen place-items-center bg-slate-100 p-4 text-slate-900">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6"><Logo /></div>

        {!token ? (
          <div>
            <h1 className="text-xl font-bold">This link is not valid</h1>
            <p className="mt-2 text-sm text-slate-500">Open the link from your email again, or ask for a new one.</p>
            <Link to="/forgot-password" className="mt-6 inline-block text-sm font-semibold text-indigo-800 hover:underline">
              Ask for a new link
            </Link>
          </div>
        ) : done ? (
          <div>
            <h1 className="text-xl font-bold">Password changed</h1>
            <p className="mt-2 text-sm text-slate-500">You can log in with your new password now.</p>
            <Link to="/login" className={`${btnPrimary} mt-6 inline-grid w-full place-items-center`}>
              Go to log in
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="grid gap-4">
            <div>
              <h1 className="text-xl font-bold">Set a new password</h1>
              <p className="mt-1 text-sm text-slate-500">At least 8 characters with a letter and a number.</p>
            </div>
            <Field label="New password" required>
              <PasswordInput
                autoFocus
                autoComplete="new-password"
                className={inputCls}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
            <Field label="Confirm new password" required>
              <PasswordInput
                autoComplete="new-password"
                className={inputCls}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </Field>
            {error && (
              <div role="alert" className="rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700">
                {error}{' '}
                {error.includes('expired') && (
                  <Link to="/forgot-password" className="font-semibold underline">Ask for a new link</Link>
                )}
              </div>
            )}
            <button className={`${btnPrimary} w-full`} disabled={busy}>
              {busy ? 'Saving...' : 'Change password'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}