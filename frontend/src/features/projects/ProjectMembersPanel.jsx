import { useCallback, useEffect, useState } from 'react';
import { api } from '../../shared/apiClient.js';
import { useToast } from '../../shared/ToastContext.jsx'; // NEW

const input =
  'h-11 flex-1 rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-200';

// The org members list may return userId as an object or a plain id
function toPerson(m) {
  const u = (typeof m.userId === 'object' && m.userId) || m.user || m;
  return {
    userId: u._id || u.id || m.userId,
    name: u.name || '',
    email: u.email || '',
    role: m.role,
  };
}

export default function ProjectMembersPanel({ orgId, projectId, canManage }) {
  const toast = useToast(); // NEW
  const base = `/organizations/${orgId}/projects/${projectId}/members`;
  const [members, setMembers] = useState([]);
  const [orgPeople, setOrgPeople] = useState([]);
  const [selected, setSelected] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await api(base);
      setMembers(r.data);
      if (canManage) {
        const o = await api(`/organizations/${orgId}/members`);
        setOrgPeople((o.data || []).map(toPerson));
      }
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }, [base, orgId, canManage]);

  useEffect(() => { load(); }, [load]);

  const memberIds = new Set(members.map((m) => String(m.userId)));
  const candidates = orgPeople.filter((p) => p.role !== 'ADMIN' && !memberIds.has(String(p.userId)));

  const add = async (e) => {
    e.preventDefault();
    if (!selected) {
      setError('Choose a person to add');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const person = candidates.find((p) => String(p.userId) === String(selected)); // NEW
      await api(base, { method: 'POST', body: { userId: selected } });
      toast.success(`${person?.name || 'Member'} added to the project`); // NEW
      setSelected('');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (userId) => {
    setError('');
    try {
      const person = members.find((m) => String(m.userId) === String(userId)); // NEW
      await api(`${base}/${userId}`, { method: 'DELETE' });
      toast.success(`${person?.name || 'Member'} removed from the project`); // NEW
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="mb-4 font-semibold">Members ({members.length})</h2>

      {canManage && (
        <form onSubmit={add} className="mb-4 flex gap-2">
          <select className={input} value={selected} onChange={(e) => setSelected(e.target.value)}>
            <option value="">Add a person...</option>
            {candidates.map((p) => (
              <option key={p.userId} value={p.userId}>
                {p.name} ({p.email})
              </option>
            ))}
          </select>
          <button
            disabled={busy}
            className="rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            Add
          </button>
        </form>
      )}

      {error && <p className="mb-3 rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700">{error}</p>}

      <ul className="divide-y divide-slate-100">
        {members.map((m) => (
          <li key={m.userId} className="flex items-center gap-3 py-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-100 text-sm font-semibold text-indigo-800">
              {(m.name || '?')[0].toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">
                {m.name}
                {m.isProjectManager && (
                  <span className="ml-2 rounded-md bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-800">
                    Project manager
                  </span>
                )}
                {m.role === 'ADMIN' && (
                  <span className="ml-2 rounded-md bg-purple-100 px-2 py-0.5 text-xs font-semibold text-purple-800">
                    Admin
                  </span>
                )}
              </div>
              <div className="truncate text-sm text-slate-500">{m.email}</div>
            </div>
            {canManage && !m.isProjectManager && (
              <button
                onClick={() => remove(m.userId)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50"
              >
                Remove
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}