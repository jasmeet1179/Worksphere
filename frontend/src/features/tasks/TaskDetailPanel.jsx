import { useEffect, useRef, useState } from 'react';
import { api } from '../../shared/apiClient.js';
import { useToast } from '../../shared/ToastContext.jsx';
import Modal, { Field, inputCls, btnPrimary, btnGhost } from '../../shared/Modal.jsx';
import { COLUMNS, priorityStyle } from './taskUi.js';

const PRIORITY = [
  ['LOW', 'Low'],
  ['MEDIUM', 'Medium'],
  ['HIGH', 'High'],
  ['URGENT', 'Urgent'],
];

// the server sends 2026-12-20T00:00:00.000Z, the date box needs 2026-12-20
const day = (d) => (d ? String(d).slice(0, 10) : '');
const when = (iso) =>
  new Date(iso).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/*
  One window for a task: change status (with a reason when blocked), edit the details and
  read or write comments. It only calls endpoints that already exist, so every permission
  check on the server still runs:
    PATCH  {base}/{taskId}            details   (admin / manager)
    PATCH  {base}/{taskId}/status     status    (admin / manager / the assignee)
    GET, POST, DELETE {base}/{taskId}/comments
*/
export default function TaskDetailPanel({ base, task, members = [], canManage, canChange, myId, onClose, onSaved }) {
  const toast = useToast();
  const originalAssignee = task.assigneeId?._id || task.assigneeId || '';

  const [form, setForm] = useState({
    title: task.title || '',
    description: task.description || '',
    priority: task.priority || 'MEDIUM',
    assigneeId: originalAssignee,
    dueDate: day(task.dueDate),
    status: task.status,
    blockedReason: task.blockedReason || '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [comments, setComments] = useState([]);
  const [loadingComments, setLoadingComments] = useState(true);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef(null);
  const commentsBase = `${base}/${task._id}/comments`;

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const hasCurrent = members.some((m) => String(m.userId) === String(originalAssignee));
  const canSave = canManage || canChange;

  useEffect(() => {
    let cancelled = false;
    api(commentsBase)
      .then((r) => !cancelled && setComments(r.data))
      .catch(() => {})
      .finally(() => !cancelled && setLoadingComments(false));
    return () => { cancelled = true; };
  }, [commentsBase]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'nearest' });
  }, [comments]);

  async function save(e) {
    e.preventDefault();
    if (canManage && form.title.trim().length < 2) return setError('Title must be at least 2 characters');
    if (form.status === 'BLOCKED' && form.status !== task.status && !form.blockedReason.trim()) {
      return setError('Write why this task is blocked');
    }

    setBusy(true);
    setError('');
    try {
      if (canManage) {
        const body = {
          title: form.title.trim(),
          description: form.description.trim(),
          priority: form.priority,
          dueDate: form.dueDate || null,
        };
        if (String(form.assigneeId) !== String(originalAssignee)) body.assigneeId = form.assigneeId || null;
        await api(`${base}/${task._id}`, { method: 'PATCH', body });
      }
      if (form.status !== task.status) {
        await api(`${base}/${task._id}/status`, {
          method: 'PATCH',
          body: { status: form.status, blockedReason: form.blockedReason.trim() },
        });
      }
      toast.success('Task updated');
      await onSaved();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  async function post(e) {
    e.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    try {
      const r = await api(commentsBase, { method: 'POST', body: { text: text.trim() } });
      setComments((prev) => [...prev, r.data]);
      setText('');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSending(false);
    }
  }

  async function removeComment(id) {
    try {
      await api(`${commentsBase}/${id}`, { method: 'DELETE' });
      setComments((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      toast.error(err.message);
    }
  }

  return (
    <Modal
      title="Task details"
      subtitle={task.projectId?.name || task.title}
      onClose={onClose}
      size="lg"
      footer={
        <>
          <button type="button" onClick={onClose} className={btnGhost} disabled={busy}>Close</button>
          {canSave && (
            <button type="submit" form="task-detail-form" className={btnPrimary} disabled={busy}>
              {busy ? 'Saving...' : 'Save changes'}
            </button>
          )}
        </>
      }
    >
      <form id="task-detail-form" onSubmit={save} noValidate className="grid gap-4 sm:grid-cols-2">
        <Field label="Title" className="sm:col-span-2">
          <input className={inputCls} value={form.title} onChange={set('title')} maxLength={200} disabled={!canManage} />
        </Field>

        <Field label="Description" className="sm:col-span-2">
          <textarea
            rows={3}
            maxLength={2000}
            value={form.description}
            onChange={set('description')}
            disabled={!canManage}
            placeholder={canManage ? 'Add details' : 'No description'}
            className="w-full resize-none rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-indigo-600 focus:ring-2 focus:ring-indigo-200 disabled:bg-slate-50"
          />
        </Field>

        <Field label="Status">
          <select className={inputCls} value={form.status} onChange={set('status')} disabled={!canChange}>
            {COLUMNS.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
          </select>
        </Field>

        <Field label="Priority">
          <select className={inputCls} value={form.priority} onChange={set('priority')} disabled={!canManage}>
            {PRIORITY.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </Field>

        <Field label="Assign to">
          <select className={inputCls} value={form.assigneeId} onChange={set('assigneeId')} disabled={!canManage}>
            <option value="">Unassigned</option>
            {!hasCurrent && originalAssignee && (
              <option value={originalAssignee}>{task.assigneeId?.name || 'Current assignee'}</option>
            )}
            {members.map((m) => <option key={m.userId} value={m.userId}>{m.name}</option>)}
          </select>
        </Field>

        <Field label="Due date">
          <input type="date" className={inputCls} value={form.dueDate} onChange={set('dueDate')} disabled={!canManage} />
        </Field>

        {form.status === 'BLOCKED' && (
          <Field label="Why is it blocked?" required className="sm:col-span-2">
            <input
              className={inputCls}
              value={form.blockedReason}
              maxLength={500}
              onChange={set('blockedReason')}
              disabled={!canChange}
              placeholder="For example: waiting for the design"
            />
          </Field>
        )}

        {error && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700 sm:col-span-2">{error}</p>
        )}
      </form>

      <div className="mt-6 border-t border-slate-200 pt-4">
        <div className="mb-3 flex items-center gap-2">
          <h3 className="text-sm font-semibold">Comments ({comments.length})</h3>
          <span className={`rounded-md px-1.5 py-0.5 text-xs font-bold ${priorityStyle[task.priority] || ''}`}>{task.priority}</span>
        </div>

        {loadingComments && <p className="text-sm text-slate-500">Loading...</p>}
        {!loadingComments && comments.length === 0 && <p className="text-sm text-slate-500">No comments yet.</p>}

        <ul className="mb-3 grid max-h-52 gap-2 overflow-y-auto">
          {comments.map((c) => {
            const canDelete = canManage || String(c.author?.id) === String(myId);
            return (
              <li key={c.id} className="rounded-lg bg-slate-100 px-3 py-2 text-sm">
                <div className="mb-0.5 flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="font-semibold text-slate-700">{c.author?.name}</span>
                  <span>{when(c.createdAt)}</span>
                </div>
                <p className="whitespace-pre-wrap break-words">{c.text}</p>
                {canDelete && (
                  <button type="button" onClick={() => removeComment(c.id)} className="mt-1 text-xs font-semibold text-red-700 hover:underline">
                    Delete
                  </button>
                )}
              </li>
            );
          })}
          <li ref={endRef} className="hidden" />
        </ul>

        <form onSubmit={post} className="flex items-end gap-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={2}
            maxLength={1000}
            placeholder="Write a comment"
            aria-label="Write a comment"
            className="flex-1 resize-none rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-200"
          />
          <button
            disabled={sending || !text.trim()}
            className="h-10 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            Post
          </button>
        </form>
      </div>
    </Modal>
  );
}
