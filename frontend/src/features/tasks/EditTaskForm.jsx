import { useState } from 'react';
import { api } from '../../shared/apiClient.js';
import Modal, { Field, inputCls, btnPrimary, btnGhost } from '../../shared/Modal.jsx';

const PRIORITY = [
  ['LOW', 'Low'],
  ['MEDIUM', 'Medium'],
  ['HIGH', 'High'],
  ['URGENT', 'Urgent'],
];

// the server sends 2026-12-20T00:00:00.000Z, the date box needs 2026-12-20
const day = (d) => (d ? String(d).slice(0, 10) : '');

export default function EditTaskForm({ base, task, members, onCancel, onSaved }) {
  const originalAssignee = task.assigneeId?._id || task.assigneeId || '';
  const [form, setForm] = useState({
    title: task.title || '',
    description: task.description || '',
    priority: task.priority || 'MEDIUM',
    assigneeId: originalAssignee,
    dueDate: day(task.dueDate),
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  // keep the current assignee in the list even if they are not in "members" any more
  const hasCurrent = members.some((m) => String(m.userId) === String(originalAssignee));

  async function submit(e) {
    e.preventDefault();
    if (form.title.trim().length < 2) return setError('Title must be at least 2 characters');

    const body = {
      title: form.title.trim(),
      description: form.description.trim(),
      priority: form.priority,
      dueDate: form.dueDate || null, // empty clears the date
    };
    // only send the assignee when it was changed
    if (String(form.assigneeId) !== String(originalAssignee)) body.assigneeId = form.assigneeId || null;

    setBusy(true);
    setError('');
    try {
      await api(`${base}/${task._id}`, { method: 'PATCH', body });
      await onSaved();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <Modal
      title="Edit task"
      subtitle={task.title}
      onClose={onCancel}
      footer={
        <>
          <button type="button" onClick={onCancel} className={btnGhost} disabled={busy}>Cancel</button>
          <button type="submit" form="edit-task-form" className={btnPrimary} disabled={busy}>
            {busy ? 'Saving...' : 'Save changes'}
          </button>
        </>
      }
    >
      <form id="edit-task-form" onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        <Field label="Title" required className="sm:col-span-2">
          <input autoFocus className={inputCls} value={form.title} onChange={set('title')} maxLength={200} />
        </Field>

        <Field label="Description" className="sm:col-span-2">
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
            {!hasCurrent && originalAssignee && (
              <option value={originalAssignee}>{task.assigneeId?.name || 'Current assignee'}</option>
            )}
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