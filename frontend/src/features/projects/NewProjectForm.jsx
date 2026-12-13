import { useState } from 'react';
import { api } from '../../shared/apiClient.js';
import { useToast } from '../../shared/ToastContext.jsx';
import Modal, { Field, inputCls, btnPrimary, btnGhost } from '../../shared/Modal.jsx';

const STATUS = [
  ['PLANNING', 'Planning'],
  ['ACTIVE', 'Active'],
  ['ON_HOLD', 'On hold'],
];
const PRIORITY = [
  ['LOW', 'Low'],
  ['MEDIUM', 'Medium'],
  ['HIGH', 'High'],
  ['URGENT', 'Urgent'],
];

export default function NewProjectForm({ orgId, onCancel, onCreated }) {
  const toast = useToast();
  const [form, setForm] = useState({
    name: '', description: '', status: 'ACTIVE', priority: 'MEDIUM', startDate: '', endDate: '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    if (form.name.trim().length < 2) return setError('Project name must be at least 2 characters');
    if (form.startDate && form.endDate && form.startDate > form.endDate) {
      return setError('The start date cannot be after the end date');
    }

    // only send the optional fields that were filled in
    const body = { name: form.name.trim(), status: form.status, priority: form.priority };
    if (form.description.trim()) body.description = form.description.trim();
    if (form.startDate) body.startDate = form.startDate;
    if (form.endDate) body.endDate = form.endDate;

    setBusy(true);
    setError('');
    try {
      await api(`/organizations/${orgId}/projects`, { method: 'POST', body });
      toast.success(`Project "${body.name}" created`);
      onCreated();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <Modal
      title="New project"
      subtitle="Create a project, then add people and tasks to it."
      onClose={onCancel}
      size="lg"
      footer={
        <>
          <button type="button" onClick={onCancel} className={btnGhost} disabled={busy}>Cancel</button>
          <button type="submit" form="new-project-form" className={btnPrimary} disabled={busy}>
            {busy ? 'Creating...' : 'Create project'}
          </button>
        </>
      }
    >
      <form id="new-project-form" onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        <Field label="Project name" required className="sm:col-span-2">
          <input autoFocus className={inputCls} value={form.name} onChange={set('name')} maxLength={120} placeholder="For example: Website redesign" />
        </Field>

        <Field label="Description" hint="Optional. What is this project about?" className="sm:col-span-2">
          <textarea
            rows={3}
            maxLength={2000}
            value={form.description}
            onChange={set('description')}
            className="w-full resize-none rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-indigo-600 focus:ring-2 focus:ring-indigo-200"
          />
        </Field>

        <Field label="Status">
          <select className={inputCls} value={form.status} onChange={set('status')}>
            {STATUS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </Field>

        <Field label="Priority">
          <select className={inputCls} value={form.priority} onChange={set('priority')}>
            {PRIORITY.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </Field>

        <Field label="Start date">
          <input type="date" className={inputCls} value={form.startDate} onChange={set('startDate')} />
        </Field>

        <Field label="End date" hint="Shown as a deadline on the calendar">
          <input type="date" className={inputCls} value={form.endDate} onChange={set('endDate')} />
        </Field>

        {error && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700 sm:col-span-2">{error}</p>
        )}
      </form>
    </Modal>
  );
}