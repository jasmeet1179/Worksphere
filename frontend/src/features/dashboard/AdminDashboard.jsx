import { useCallback, useEffect, useState } from 'react';
import { api } from '../../shared/apiClient.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useToast } from '../../shared/ToastContext.jsx';
import { useProjects } from '../projects/useProjects.js';
import ConfirmDialog from '../../shared/ConfirmDialog.jsx';
import Modal, { Field, inputCls, btnPrimary, btnGhost } from '../../shared/Modal.jsx';

const card = 'rounded-xl border border-slate-200 bg-white p-5';

const roleStyle = {
  ADMIN: 'bg-purple-100 text-purple-800',
  MANAGER: 'bg-blue-100 text-blue-800',
  MEMBER: 'bg-green-100 text-green-800',
};

// Works whether the API returns {user:{...}}, {userId:{...}} or flat fields
function normalize(m) {
  const u = m.user || (typeof m.userId === 'object' ? m.userId : null) || m;
  return {
    id: m.memberId || m._id || m.id,
    userId: String(m.userId?._id || m.userId || ''),
    name: u.name || '',
    email: u.email || '',
    role: m.role,
  };
}

// a random password that always has a letter and a number
function generatePassword() {
  const letters = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';
  const digits = '23456789';
  const all = letters + digits;
  const pick = (set, n) => {
    const bytes = crypto.getRandomValues(new Uint32Array(n));
    return [...bytes].map((b) => set[b % set.length]).join('');
  };
  return pick(letters, 1) + pick(digits, 1) + pick(all, 8);
}

const emptyForm = { name: '', email: '', role: 'MEMBER', password: '', projectIds: [] };

export default function AdminDashboard() {
  const { user, activeOrg } = useAuth();
  const myId = String(user?.id || user?._id || '');
  const toast = useToast();
  const projects = useProjects();
  const orgId = activeOrg?.organizationId;
  const isAdmin = activeOrg?.role === 'ADMIN';
  const isMember = activeOrg?.role === 'MEMBER';
  const canAdd = activeOrg?.role === 'ADMIN' || activeOrg?.role === 'MANAGER';

  const [open, setOpen] = useState(false);
  const [team, setTeam] = useState([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState('');

  const [acc, setAcc] = useState(emptyForm);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState(null); // {name, email, password} after a successful create

  const [removeTarget, setRemoveTarget] = useState(null);
  const [removing, setRemoving] = useState(false);

  const loadTeam = useCallback(async () => {
    if (!orgId) return;
    // the backend only lets ADMIN and MANAGER read the team list, so a MEMBER does not ask
    if (isMember) {
      setLoading(false);
      return;
    }
    try {
      const r = await api(`/organizations/${orgId}/members`);
      setTeam((r.data || []).map(normalize));
      setListError('');
    } catch (e) {
      setListError(e.message);
    } finally {
      setLoading(false);
    }
  }, [orgId, isMember]);

  useEffect(() => { loadTeam(); }, [loadTeam]);

  const openPopup = () => {
    setAcc(emptyForm);
    setError('');
    setCreated(null);
    setOpen(true);
  };

  const closePopup = () => setOpen(false);

  const toggleProject = (id) => {
    setAcc((a) => ({
      ...a,
      projectIds: a.projectIds.includes(id) ? a.projectIds.filter((p) => p !== id) : [...a.projectIds, id],
    }));
  };

  const createAccount = async (e) => {
    e.preventDefault();

    if (acc.name.trim().length < 2) return setError('Name must be at least 2 characters');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(acc.email.trim())) return setError('Enter a valid email address');
    if (acc.password.length < 8 || !/[A-Za-z]/.test(acc.password) || !/\d/.test(acc.password)) {
      return setError('Password needs 8+ characters with a letter and a number');
    }

    setBusy(true);
    setError('');
    try {
      await api(`/organizations/${orgId}/members`, { method: 'POST', body: acc });
      const n = acc.projectIds.length;
      toast.success(
        n ? `${acc.name} was added to the team and ${n} project${n > 1 ? 's' : ''}` : `${acc.name} was added to the team`
      );
      setCreated({ name: acc.name.trim(), email: acc.email.trim(), password: acc.password });
      loadTeam();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const copyLogin = async () => {
    try {
      await navigator.clipboard.writeText(`Email: ${created.email}\nPassword: ${created.password}`);
      toast.success('Login details copied');
    } catch {
      toast.error('Could not copy. Select the text and copy it by hand.');
    }
  };

  const removeMember = async () => {
    setRemoving(true);
    try {
      await api(`/organizations/${orgId}/members/${removeTarget.userId}`, { method: 'DELETE' });
      toast.success(`${removeTarget.name} was removed`);
      setRemoveTarget(null);
      loadTeam();
    } catch (err) {
      toast.error(err.message);
      setRemoveTarget(null);
    } finally {
      setRemoving(false);
    }
  };

  // a MEMBER sees a short message instead of a page full of errors.
  // This stays AFTER all the hooks above, because hooks must always run first.
  if (isMember) {
    return (
      <div>
        <h1 className="text-2xl font-bold">Members</h1>
        <p className="mt-2 text-slate-500">Only admins and managers can see the team list.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Members</h1>
          <p className="text-slate-500">
            {canAdd ? 'Add people to your organization and manage your team' : 'People in your organization'}
          </p>
        </div>
        {canAdd && (
          <button onClick={openPopup} className={btnPrimary}>
            + Add member
          </button>
        )}
      </div>

      <div className={card}>
        <h2 className="mb-4 font-semibold">Team ({team.length})</h2>
        {loading && <p className="text-slate-500">Loading team...</p>}
        {listError && <p className="text-red-700">{listError}</p>}
        <ul className="divide-y divide-slate-100">
          {team.map((m) => (
            <li key={m.id} className="flex items-center gap-3 py-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-100 text-sm font-semibold text-indigo-800">
                {(m.name || m.email || '?')[0].toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">{m.name}</div>
                <div className="truncate text-sm text-slate-500">{m.email}</div>
              </div>
              <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${roleStyle[m.role] || ''}`}>
                {m.role}
              </span>
              {isAdmin && m.role !== 'ADMIN' && m.userId !== myId && (
                <button
                  onClick={() => setRemoveTarget(m)}
                  className="rounded-md border border-red-200 px-2 py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
                >
                  Remove
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>

      {canAdd && open && !created && (
        <Modal
          title="Add a team member"
          subtitle="Create an account and choose which projects they can see."
          onClose={closePopup}
          size="lg"
          footer={
            <>
              <button type="button" onClick={closePopup} className={btnGhost} disabled={busy}>Cancel</button>
              <button type="submit" form="add-member-form" className={btnPrimary} disabled={busy}>
                {busy ? 'Creating...' : 'Create account'}
              </button>
            </>
          }
        >
          <form id="add-member-form" onSubmit={createAccount} noValidate className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" required>
              <input autoFocus className={inputCls} value={acc.name}
                onChange={(e) => setAcc({ ...acc, name: e.target.value })} />
            </Field>
            <Field label="Email" required>
              <input className={inputCls} type="email" value={acc.email}
                onChange={(e) => setAcc({ ...acc, email: e.target.value })} />
            </Field>

            <Field
              label="Role"
              hint={acc.role === 'MANAGER'
                ? 'Can create and assign tasks in the projects they are added to'
                : 'Can see their projects and update their own tasks'}
            >
              <select className={inputCls} value={acc.role}
                onChange={(e) => setAcc({ ...acc, role: e.target.value })}>
                <option value="MEMBER">Member</option>
                <option value="MANAGER">Manager</option>
              </select>
            </Field>

            <Field label="Password" required hint="At least 8 characters with a letter and a number">
              <div className="flex gap-2">
                <input className={inputCls} type="text" value={acc.password} autoComplete="off"
                  onChange={(e) => setAcc({ ...acc, password: e.target.value })} />
                <button type="button" onClick={() => setAcc({ ...acc, password: generatePassword() })}
                  className="h-11 shrink-0 rounded-lg border border-slate-300 px-3 text-sm font-medium hover:bg-slate-50">
                  Generate
                </button>
              </div>
            </Field>

            <div className="grid gap-1.5 sm:col-span-2">
              <span className="text-sm font-medium text-slate-700">Add to projects (optional)</span>
              <div className="max-h-44 overflow-y-auto rounded-lg border border-slate-300 p-1.5">
                {projects.loading && <p className="p-2 text-sm text-slate-500">Loading projects...</p>}
                {!projects.loading && projects.items.length === 0 && (
                  <p className="p-2 text-sm text-slate-500">No projects yet. You can add people to projects later.</p>
                )}
                {projects.items.map((p) => (
                  <label key={p._id} className="flex cursor-pointer items-center gap-3 rounded-md px-2.5 py-2 text-sm hover:bg-slate-50">
                    <input
                      type="checkbox"
                      checked={acc.projectIds.includes(p._id)}
                      onChange={() => toggleProject(p._id)}
                      className="size-4 accent-indigo-600"
                    />
                    {p.name}
                  </label>
                ))}
              </div>
            </div>

            {error && (
              <p role="alert" className="rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700 sm:col-span-2">{error}</p>
            )}
          </form>
        </Modal>
      )}

      {canAdd && open && created && (
        <Modal
          title="Account created"
          subtitle={`${created.name} can log in now. Share these details with them.`}
          onClose={closePopup}
          footer={
            <>
              <button type="button" onClick={openPopup} className={btnGhost}>Add another</button>
              <button type="button" onClick={closePopup} className={btnPrimary}>Done</button>
            </>
          }
        >
          <div className="rounded-xl bg-slate-100 p-4 text-sm">
            <div className="mb-2 flex justify-between gap-4">
              <span className="text-slate-500">Email</span>
              <span className="break-all font-medium">{created.email}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">Password</span>
              <span className="break-all font-mono font-medium">{created.password}</span>
            </div>
          </div>
          <button type="button" onClick={copyLogin} className={`${btnGhost} mt-4 w-full`}>
            Copy login details
          </button>
          <p className="mt-3 text-xs text-slate-500">
            The password is only shown now. It cannot be read again later, so copy it before you close this window.
          </p>
        </Modal>
      )}

      {removeTarget && (
        <ConfirmDialog
          danger
          busy={removing}
          title={`Remove ${removeTarget.name}?`}
          message="They lose access to this organization and are removed from all its projects. Their tasks stay but become unassigned. If they belong to no other organization, their account is deleted for good."
          confirmLabel="Remove person"
          onConfirm={removeMember}
          onCancel={() => setRemoveTarget(null)}
        />
      )}
    </div>
  );
}