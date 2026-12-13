import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../shared/apiClient.js';
import Logo from '../../shared/Logo.jsx';
import { Field, inputCls, btnPrimary } from '../../shared/Modal.jsx';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!email.trim()) return setError('Enter your email');
    setBusy(true);
    setError('');
    try {
      await api('/auth/forgot-password', { method: 'POST', body: { email: email.trim() } });
      setSent(true);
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

        {sent ? (
          <div>
            <h1 className="text-xl font-bold">Check your email</h1>
            <p className="mt-2 text-sm text-slate-500">
              If <strong>{email}</strong> has an account, we sent a link to reset the password. The link works for
              15 minutes. Check your spam folder if you cannot see it.
            </p>
            <Link to="/login" className="mt-6 inline-block text-sm font-semibold text-indigo-800 hover:underline">
              Back to log in
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="grid gap-4">
            <div>
              <h1 className="text-xl font-bold">Forgot your password?</h1>
              <p className="mt-1 text-sm text-slate-500">Enter your email and we will send you a link to set a new one.</p>
            </div>
            <Field label="Email" required>
              <input
                type="email"
                autoFocus
                autoComplete="email"
                className={inputCls}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
            {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700">{error}</p>}
            <button className={`${btnPrimary} w-full`} disabled={busy}>
              {busy ? 'Sending...' : 'Send reset link'}
            </button>
            <Link to="/login" className="text-center text-sm text-slate-500 hover:underline">
              Back to log in
            </Link>
          </form>
        )}
      </div>
    </div>
  );
}