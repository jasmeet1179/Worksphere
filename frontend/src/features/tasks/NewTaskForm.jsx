import { useState } from 'react';
import { api } from '../../shared/apiClient.js';
import Modal, { Field, inputCls, btnPrimary, btnGhost } from '../../shared/Modal.jsx';

const PRIORITY = [
  ['LOW', 'Low'],
  ['MEDIUM', 'Medium'],
  ['HIGH', 'High'],
  ['URGENT', 'Urgent'],
];

export default function NewTaskForm({ base, members, onCancel, onCreated }) {
  const [form, setForm] = useState({ title: '', description: '', priority: 'MEDIUM', assigneeId: '', dueDate: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    if (form.title.trim().length < 2) return setError('Title must be at least 2 characters');

    const body = { title: form.title.trim(), priority: form.priority };
    if (form.description.trim()) body.description = form.description.trim();
    if (form.assigneeId) body.assigneeId = form.assigneeId;
    if (form.dueDate) body.dueDate = form.dueDate;

    setBusy(true);
    setError('');
    try {
      await api(base, { method: 'POST', body });
      await onCreated(); // the board shows the success message and reloads
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <Modal
      title="New task"
      subtitle="Add a task to this project and choose who works on it."
      onClose={onCancel}
      footer={
        <>
          <button type="button" onClick={onCancel} className={btnGhost} disabled={busy}>Cancel</button>
          <button type="submit" form="new-task-form" className={btnPrimary} disabled={busy}>
            {busy ? 'Creating...' : 'Create task'}
          </button>
        </>
      }
    >
      <form id="new-task-form" onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        <Field label="Title" required className="sm:col-span-2">
          <input autoFocus className={inputCls} value={form.title} onChange={set('title')} maxLength={200} placeholder="What needs to be done?" />
        </Field>

        <Field label="Description" hint="Optional" className="sm:col-span-2">
          <textarea
            rows={3}
            maxLength={2000}
            value={form.description}
            onChange={set('description')}
            className="w-full resize-none rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-indigo-600 focus:ring-2 focus:ring-indigo-200"
          />
        </Field>

        <Field label="Assign to">
          <select className={inputCls} value={form.assigneeId} onChange={set('assigneeId')}>
            <option value="">Unassigned</option>
            {members.map((m) => (
              <option key={m.userId} value={m.userId}>{m.name}</option>
            ))}
          </select>
        </Field>

        <Field label="Priority">
          <select className={inputCls} value={form.priority} onChange={set('priority')}>
            {PRIORITY.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </Field>

        <Field label="Due date" hint="Shown on the calendar">
          <input type="date" className={inputCls} value={form.dueDate} onChange={set('dueDate')} />
        </Field>

        {error && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700 sm:col-span-2">{error}</p>
        )}
      </form>
    </Modal>
  );
}