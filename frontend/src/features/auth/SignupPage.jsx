import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import AuthLayout from './AuthLayout.jsx';
import PasswordInput from '../../shared/PasswordInput.jsx';
import { useAuth } from './AuthContext.jsx';
import { api } from '../../shared/apiClient.js';
import { useToast } from '../../shared/ToastContext.jsx'; // NEW

const input =
  'h-12 w-full rounded-lg border border-slate-300 px-3.5 text-[15px] outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-200';

export default function SignupPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast(); // NEW: must stay above the early return below
  const [form, setForm] = useState({ name: '', email: '', organizationName: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.password.length < 8 || !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) {
      setError('Password needs 8+ characters with a letter and a number');
      return;
    }

    setBusy(true);
    try {
      const body = Object.fromEntries(Object.entries(form).filter(([, v]) => v !== ''));
      await api('/auth/signup', { method: 'POST', body });
      toast.success('Account created. You can log in now.'); // NEW
      navigate('/login');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout>
      <h2 className="mb-2 text-3xl font-bold">Create your account</h2>
      <p className="mb-6 text-slate-500">You will be the admin of your own workspace.</p>
      <form onSubmit={submit} noValidate className="grid gap-4">
        <label className="grid gap-2 text-sm">
          Full name
          <input name="name" placeholder="Your name" value={form.name} onChange={change} className={input} />
        </label>
        <label className="grid gap-2 text-sm">
          Email
          <input name="email" type="email" placeholder="you@company.com" value={form.email} onChange={change} className={input} />
        </label>
        <label className="grid gap-2 text-sm">
          Organization name (optional)
          <input name="organizationName" placeholder="Acme Corp" value={form.organizationName} onChange={change} className={input} />
        </label>
        <label className="grid gap-2 text-sm">
          Password
          <PasswordInput name="password" placeholder="8+ characters, a letter and a number" value={form.password} onChange={change} autoComplete="new-password" />
        </label>
        {error && <p className="rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700">{error}</p>}
        <button disabled={busy} className="h-12 rounded-lg bg-indigo-600 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
          {busy ? 'Creating account...' : 'Create account'}
        </button>
      </form>
      <p className="mt-5 text-slate-500">
        Already have an account? <Link to="/login" className="text-indigo-800 underline">Log in</Link>
      </p>
    </AuthLayout>
  );
}