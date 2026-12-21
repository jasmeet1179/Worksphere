import { useState } from 'react';
import { COLUMNS, priorityStyle, dueText } from './taskUi.js';

const initials = (name = '') =>
  name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();

export default function TaskCard({
  task,
  canChange,
  canManage = false,
  onEdit,
  onDelete,
  onComments,
  onOpen,
  onStatusChange,
  draggable = false,
  dragging = false,
  onDragStart,
  onDragEnd,
}) {
  const [askReason, setAskReason] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  const pick = async (status) => {
    if (status === task.status) return;
    if (status === 'BLOCKED') {
      setAskReason(true);
      return;
    }
    setError('');
    try {
      await onStatusChange(task._id, status);
    } catch (e) {
      setError(e.message);
    }
  };

  const confirmBlocked = async () => {
    if (!reason.trim()) {
      setError('Write why this task is blocked');
      return;
    }
    setError('');
    try {
      await onStatusChange(task._id, 'BLOCKED', reason);
      setAskReason(false);
      setReason('');
    } catch (e) {
      setError(e.message);
    }
  };

  const due = task.dueDate ? dueText(task.dueDate, task.status) : '';
  const overdue = due.startsWith('Overdue');
  const assignee = task.assigneeId;

  return (
    <div
      draggable={draggable}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onClick={(e) => {
        // a click on the card itself opens the details; buttons and the dropdown keep their own job
        if (onOpen && !e.target.closest('button, select, input, textarea, a')) onOpen(task);
      }}
      className={`rounded-xl border border-slate-200 bg-white p-3 shadow-sm transition ${
        draggable ? 'cursor-grab active:cursor-grabbing hover:shadow-md' : onOpen ? 'cursor-pointer hover:shadow-md' : ''
      } ${dragging ? 'opacity-40' : ''}`}
    >
      <div className="mb-1 text-sm font-semibold leading-snug">{task.title}</div>
      {task.description && <p className="mb-2 line-clamp-2 text-xs text-slate-500">{task.description}</p>}

      <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
        <span className={`rounded-md px-1.5 py-0.5 font-bold ${priorityStyle[task.priority]}`}>{task.priority}</span>
        {due && (
          <span className={`rounded-md bg-slate-100 px-1.5 py-0.5 ${overdue ? 'font-semibold text-red-700' : 'text-slate-600'}`}>
            {due}
          </span>
        )}
      </div>

      {task.status === 'BLOCKED' && task.blockedReason && (
        <p className="mb-2 rounded bg-red-50 px-2 py-1 text-xs text-red-700">Blocked: {task.blockedReason}</p>
      )}

      <div className="mb-2 flex items-center justify-between gap-2">
        {assignee ? (
          <div className="flex min-w-0 items-center gap-1.5" title={assignee.name}>
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-indigo-100 text-[10px] font-bold text-indigo-800">
              {initials(assignee.name)}
            </span>
            <span className="truncate text-xs text-slate-600">{assignee.name}</span>
          </div>
        ) : (
          <span className="text-xs text-slate-400">Unassigned</span>
        )}
        {onComments && (
          <button onClick={() => onComments(task)} className="shrink-0 text-xs font-semibold text-indigo-800 hover:underline">
            Comments
          </button>
        )}
      </div>

      {canChange && (
        <select
          value={task.status}
          onChange={(e) => pick(e.target.value)}
          aria-label="Change status"
          className="h-8 w-full rounded-md border border-slate-300 px-2 text-xs outline-none focus:border-indigo-600"
        >
          {COLUMNS.map((c) => (
            <option key={c.key} value={c.key}>{c.label}</option>
          ))}
        </select>
      )}

      {askReason && (
        <div className="mt-2 grid gap-2">
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Why is it blocked?"
            className="h-8 rounded-md border border-slate-300 px-2 text-xs outline-none focus:border-indigo-600"
          />
          <div className="flex gap-2">
            <button onClick={confirmBlocked} className="rounded-md bg-red-600 px-2 py-1 text-xs font-semibold text-white">
              Mark blocked
            </button>
            <button onClick={() => { setAskReason(false); setError(''); }} className="rounded-md border border-slate-200 px-2 py-1 text-xs">
              Cancel
            </button>
          </div>
        </div>
      )}

      {canManage && (
        <div className="mt-2 flex gap-2 border-t border-slate-100 pt-2">
          <button onClick={() => onEdit(task)} className="rounded-md border border-slate-200 px-2 py-1 text-xs hover:bg-slate-50">
            Edit
          </button>
          <button onClick={() => onDelete(task)} className="rounded-md border border-red-200 px-2 py-1 text-xs text-red-700 hover:bg-red-50">
            Delete
          </button>
        </div>
      )}

      {error && <p className="mt-2 text-xs text-red-700">{error}</p>}
    </div>
  );
}