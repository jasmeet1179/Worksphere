import { useLayoutEffect, useRef, useState } from 'react';
import { api } from '../shared/apiClient.js';
import { useAuth } from '../features/auth/AuthContext.jsx';
import { useToast } from '../shared/ToastContext.jsx';
import ConfirmDialog from '../shared/ConfirmDialog.jsx';
import PasswordInput from '../shared/PasswordInput.jsx';
import { getTheme, setTheme } from '../shared/theme.js';

const send = (path, method, body) => api(path, { method, body });

const useNotify = () => {
  const toast = useToast();
  return { ok: (m) => toast.success(m), fail: (m) => toast.error(m) };
};

const card = 'rounded-xl border border-slate-200 bg-white';
const input =
  'h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-200 disabled:bg-slate-50 disabled:text-slate-500';
const primary =
  'h-10 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60';

function Field({ label, hint, children }) {
  return (
    <label className="grid gap-1.5 text-sm font-medium text-slate-700">
      {label}
      {children}
      {hint && <span className="text-xs font-normal text-slate-500">{hint}</span>}
    </label>
  );
}

// a card with a title on top, the content, and an optional footer bar for the save button
function Section({ title, text, children, footer, danger }) {
  return (
    <section className={`${card} ${danger ? 'border-red-200' : ''}`}>
      <div className="border-b border-slate-100 px-5 py-4">
        <h2 className={`font-semibold ${danger ? 'text-red-700' : ''}`}>{title}</h2>
        {text && <p className="mt-0.5 text-sm text-slate-500">{text}</p>}
      </div>
      <div className="px-5 py-5">{children}</div>
      {footer && (
        <div className="flex justify-end rounded-b-xl border-t border-slate-100 bg-slate-50 px-5 py-3">{footer}</div>
      )}
    </section>
  );
}

// reload so the name in the top bar updates (the page reads the user once at start)
const reloadSoon = () => setTimeout(() => window.location.reload(), 800);

const initialsOf = (name = '') =>
  name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();

/* ---------------- Profile ---------------- */

function ProfileTab() {
  const { user, activeOrg } = useAuth();
  const { ok, fail } = useNotify();
  const [name, setName] = useState(user?.name || '');
  const [busy, setBusy] = useState(false);

  async function save(e) {
    e.preventDefault();
    if (name.trim().length < 2) return fail('Name must be at least 2 characters');
    setBusy(true);
    try {
      await send('/auth/me', 'PATCH', { name: name.trim() });
      ok('Profile updated');
      reloadSoon();
    } catch (err) {
      fail(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save}>
      <Section
        title="Profile"
        text="Your name is shown to your team on tasks and comments."
        footer={
          <button className={primary} disabled={busy || name.trim() === user?.name}>
            {busy ? 'Saving...' : 'Save profile'}
          </button>
        }
      >
        <div className="mb-5 flex items-center gap-4">
          <div className="grid size-16 place-items-center rounded-full bg-indigo-600 text-xl font-bold text-white">
            {initialsOf(user?.name)}
          </div>
          <div>
            <div className="font-semibold">{user?.name}</div>
            <div className="text-sm text-slate-500">{user?.email}</div>
            <span className="mt-1 inline-block rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-800">
              {activeOrg?.role}
            </span>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name">
            <input className={input} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
          </Field>
          <Field label="Email" hint="Email cannot be changed">
            <input className={input} value={user?.email || ''} disabled />
          </Field>
        </div>
      </Section>
    </form>
  );
}

/* ---------------- Security ---------------- */

function PasswordSection() {
  const { ok, fail } = useNotify();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  async function save(e) {
    e.preventDefault();
    const { currentPassword, newPassword, confirm } = form;
    if (!currentPassword) return fail('Enter your current password');
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      return fail('Password needs 8+ characters with a letter and a number');
    }
    if (newPassword !== confirm) return fail('The new passwords do not match');

    setBusy(true);
    try {
      await send('/auth/change-password', 'POST', { currentPassword, newPassword });
      ok('Password changed. Other devices were logged out.');
      setForm({ currentPassword: '', newPassword: '', confirm: '' });
    } catch (err) {
      fail(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save}>
      <Section
        title="Change password"
        text="At least 8 characters with a letter and a number. Your other devices will be logged out."
        footer={
          <button className={primary} disabled={busy}>
            {busy ? 'Saving...' : 'Change password'}
          </button>
        }
      >
        <div className="grid gap-4">
          <Field label="Current password">
            <PasswordInput autoComplete="current-password" className={input} value={form.currentPassword} onChange={set('currentPassword')} />
          </Field>
          <Field label="New password">
            <PasswordInput autoComplete="new-password" className={input} value={form.newPassword} onChange={set('newPassword')} />
          </Field>
          <Field label="Confirm new password">
            <PasswordInput autoComplete="new-password" className={input} value={form.confirm} onChange={set('confirm')} />
          </Field>
        </div>
      </Section>
    </form>
  );
}

function SessionsSection() {
  const { logout } = useAuth();
  const { fail } = useNotify();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  async function logoutAll() {
    setBusy(true);
    try {
      await send('/auth/logout-all', 'POST');
      await logout(); // clears this browser too
    } catch (err) {
      fail(err.message);
      setBusy(false);
      setAsking(false);
    }
  }

  return (
    <>
      <Section
        danger
        title="Sessions"
        text="Lost a phone or used a shared computer? This logs you out everywhere. You will need to log in again."
      >
        <button
          onClick={() => setAsking(true)}
          className="h-10 rounded-lg border border-red-300 px-4 text-sm font-semibold text-red-700 hover:bg-red-50"
        >
          Log out of all devices
        </button>
      </Section>

      {asking && (
        <ConfirmDialog
          danger
          busy={busy}
          title="Log out of all devices?"
          message="This includes the device you are using now. You will need to log in again."
          confirmLabel="Log out everywhere"
          onConfirm={logoutAll}
          onCancel={() => setAsking(false)}
        />
      )}
    </>
  );
}

function SecurityTab() {
  return (
    <div className="grid items-start gap-4 xl:grid-cols-2">
      <PasswordSection />
      <SessionsSection />
    </div>
  );
}

/* ---------------- Organization ---------------- */

function OrganizationTab() {
  const { activeOrg } = useAuth();
  const { ok, fail } = useNotify();
  const isAdmin = activeOrg?.role === 'ADMIN';
  const [name, setName] = useState(activeOrg?.organizationName || '');
  const [busy, setBusy] = useState(false);

  async function save(e) {
    e.preventDefault();
    if (name.trim().length < 2) return fail('Organization name must be at least 2 characters');
    setBusy(true);
    try {
      await send(`/organizations/${activeOrg.organizationId}`, 'PATCH', { name: name.trim() });
      ok('Organization renamed');
      reloadSoon();
    } catch (err) {
      fail(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save}>
      <Section
        title="Organization"
        text={isAdmin ? 'You are an admin, so you can rename the organization.' : 'Only an admin can change the organization name.'}
        footer={
          isAdmin ? (
            <button className={primary} disabled={busy || name.trim() === activeOrg.organizationName}>
              {busy ? 'Saving...' : 'Save organization'}
            </button>
          ) : null
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Organization name">
            <input className={input} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} disabled={!isAdmin} />
          </Field>
          <Field label="Your role">
            <input className={input} value={activeOrg?.role || ''} disabled />
          </Field>
        </div>
      </Section>
    </form>
  );
}

/* ---------------- Appearance ---------------- */

// small picture of the app in light or dark. Fixed colours, so it looks the same in both modes
function ThemePreview({ dark }) {
  const bg = dark ? '#0f172a' : '#f1f5f9';
  const panel = dark ? '#1e293b' : '#ffffff';
  const line = dark ? '#475569' : '#cbd5e1';
  return (
    <div className="h-40 w-full overflow-hidden rounded-lg border border-slate-200" style={{ background: bg }} aria-hidden="true">
      <div className="flex h-full">
        <div className="w-1/4 p-2" style={{ background: panel }}>
          <div className="mb-1.5 h-1.5 w-full rounded" style={{ background: '#6366f1' }} />
          <div className="mb-1.5 h-1.5 w-3/4 rounded" style={{ background: line }} />
          <div className="h-1.5 w-2/3 rounded" style={{ background: line }} />
        </div>
        <div className="flex-1 p-2">
          <div className="mb-2 h-2 w-1/3 rounded" style={{ background: line }} />
          <div className="grid grid-cols-2 gap-1.5">
            <div className="h-8 rounded" style={{ background: panel }} />
            <div className="h-8 rounded" style={{ background: panel }} />
          </div>
        </div>
      </div>
    </div>
  );
}

function AppearanceTab() {
  const [theme, setThemeState] = useState(getTheme());

  function choose(next) {
    setTheme(next);
    setThemeState(next);
  }

  const tile = (value, label) => (
    <button
      type="button"
      onClick={() => choose(value)}
      aria-pressed={theme === value}
      className={`grid gap-2 rounded-xl border-2 p-2 text-left ${
        theme === value ? 'border-indigo-600' : 'border-slate-200 hover:border-slate-300'
      }`}
    >
      <ThemePreview dark={value === 'dark'} />
      <div className="flex items-center justify-between px-1 pb-1 text-sm font-semibold">
        {label}
        {theme === value && <span className="text-xs font-medium text-indigo-800">Selected</span>}
      </div>
    </button>
  );

  return (
    <Section title="Appearance" text="Choose how WorkSphere looks. This is saved on this browser.">
      <div className="grid gap-4 sm:grid-cols-2">
        {tile('light', 'Light')}
        {tile('dark', 'Dark')}
      </div>
    </Section>
  );
}

/* ---------------- Page ---------------- */

const TABS = [
  ['profile', 'Profile', ProfileTab],
  ['security', 'Security', SecurityTab],
  ['organization', 'Organization', OrganizationTab],
  ['appearance', 'Appearance', AppearanceTab],
];

export default function SettingsPage() {
  const [tab, setTab] = useState('profile');
  const tabRefs = useRef({});
  const [bar, setBar] = useState({ left: 0, width: 0 });

  // slide the underline under the chosen tab
  useLayoutEffect(() => {
    const el = tabRefs.current[tab];
    if (el) setBar({ left: el.offsetLeft, width: el.offsetWidth });
  }, [tab]);
  const Current = TABS.find(([key]) => key === tab)[2];

  return (
    <div>
      <div className="mb-5">
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-slate-500">Manage your account and organization</p>
      </div>

      <div className="grid gap-5">
        <nav aria-label="Settings sections" className="relative flex gap-1 overflow-x-auto border-b border-slate-200">
          {TABS.map(([key, label]) => (
            <button
              key={key}
              ref={(el) => { tabRefs.current[key] = el; }}
              onClick={() => setTab(key)}
              aria-current={tab === key ? 'page' : undefined}
              className={`shrink-0 px-4 py-2.5 text-sm font-semibold ${
                tab === key ? 'text-indigo-800' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
          <i
            className="tab-indicator absolute -bottom-px h-0.5 bg-indigo-600"
            style={{ left: bar.left, width: bar.width }}
            aria-hidden="true"
          />
        </nav>

        <div key={tab} className="min-w-0 max-w-3xl">
          <Current />
        </div>
      </div>
    </div>
  );
}