import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import AuthLayout from './AuthLayout.jsx';
import PasswordInput from '../../shared/PasswordInput.jsx';
import { useAuth } from './AuthContext.jsx';
import { useToast } from '../../shared/ToastContext.jsx'; // NEW

const input =
  'h-12 w-full rounded-lg border border-slate-300 px-3.5 text-[15px] outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-200';

export default function LoginPage() {
  const { user, login } = useAuth();
  const toast = useToast(); // NEW: must stay above the early return below
  const [form, setForm] = useState({ email: '', password: '' });
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(form.email, form.password, remember);
      toast.success('Logged in successfully'); // NEW: runs only if login worked
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout>
      <h2 className="mb-2 text-3xl font-bold">Log in</h2>
      <p className="mb-6 text-slate-500">Welcome back. Enter your details.</p>
      <form onSubmit={submit} className="grid gap-4">
        <label className="grid gap-2 text-sm">
          Email
          <input name="email" type="email" placeholder="you@company.com" value={form.email} onChange={change} required className={input} />
        </label>
        <label className="grid gap-2 text-sm">
          Password
          <PasswordInput name="password" placeholder="Password" value={form.password} onChange={change} autoComplete="current-password" />
        </label>
        <div className="flex items-center justify-between text-sm text-slate-500">
          <label className="flex cursor-pointer items-center gap-2">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="size-4 accent-indigo-600" />
            Remember me
          </label>
          <Link to="/forgot-password" className="text-indigo-800 underline">Forgot password?</Link>
        </div>
        {error && <p className="rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700">{error}</p>}
        <button disabled={busy} className="h-12 rounded-lg bg-indigo-600 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
          {busy ? 'Logging in...' : 'Log in'}
        </button>
      </form>
      <p className="mt-5 text-slate-500">
        New here? <Link to="/signup" className="text-indigo-800 underline">Create an account</Link>
      </p>
      
    </AuthLayout>
  );
}