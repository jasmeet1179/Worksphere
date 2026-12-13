import { useState } from 'react';
import { api } from '../../shared/apiClient.js';

const input =
  'h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-200';

// the backend sends dates like 2026-12-20T00:00:00.000Z, the date box needs 2026-12-20
const toDateInput = (d) => (d ? String(d).slice(0, 10) : '');

export default function EditProjectForm({ project, orgId, onSaved, onCancel }) {
  const [form, setForm] = useState({
    name: project.name || '',
    description: project.description || '',
    status: project.status,
    priority: project.priority,
    startDate: toDateInput(project.startDate),
    endDate: toDateInput(project.endDate),
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      // an empty date is sent as '' and the backend clears it
      await api(`/organizations/${orgId}/projects/${project._id}`, { method: 'PATCH', body: form });
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      onClick={onCancel}
    >
      <form
        onSubmit={submit}
        noValidate
        onClick={(e) => e.stopPropagation()}
        className="grid max-h-[90vh] w-full max-w-lg gap-4 overflow-y-auto rounded-xl bg-white p-6 shadow-xl sm:grid-cols-2"
      >
        <div className="flex items-center justify-between sm:col-span-2">
          <h2 className="text-lg font-semibold">Edit project</h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close"
            className="rounded-md px-2 py-1 text-xl leading-none text-slate-500 hover:bg-slate-100"
          >
            ×
          </button>
        </div>

        <label className="grid gap-1.5 text-sm sm:col-span-2">
          Project name
          <input name="name" value={form.name} onChange={change} className={input} />
        </label>
        <label className="grid gap-1.5 text-sm sm:col-span-2">
          Description
          <input name="description" value={form.description} onChange={change} className={input} />
        </label>
        <label className="grid gap-1.5 text-sm">
          Status
          <select name="status" value={form.status} onChange={change} className={input}>
            <option value="PLANNING">Planning</option>
            <option value="ACTIVE">Active</option>
            <option value="ON_HOLD">On hold</option>
            <option value="COMPLETED">Completed</option>
            <option value="ARCHIVED">Archived</option>
          </select>
        </label>
        <label className="grid gap-1.5 text-sm">
          Priority
          <select name="priority" value={form.priority} onChange={change} className={input}>
            <option value="LOW">Low</option>
            <option value="MEDIUM">Medium</option>
            <option value="HIGH">High</option>
            <option value="URGENT">Urgent</option>
          </select>
        </label>
        <label className="grid gap-1.5 text-sm">
          Start date
          <input name="startDate" type="date" value={form.startDate} onChange={change} className={input} />
        </label>
        <label className="grid gap-1.5 text-sm">
          End date
          <input name="endDate" type="date" value={form.endDate} onChange={change} className={input} />
        </label>

        {error && <p className="rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700 sm:col-span-2">{error}</p>}

        <div className="flex gap-3 sm:col-span-2">
          <button
            disabled={busy}
            className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {busy ? 'Saving...' : 'Save changes'}
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm hover:bg-slate-50"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}