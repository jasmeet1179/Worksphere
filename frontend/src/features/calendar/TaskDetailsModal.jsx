import { Link } from 'react-router-dom';
import { COLUMNS, priorityStyle } from '../tasks/taskUi.js';

export default function TaskDetailsModal({ task, onClose }) {
  const column = COLUMNS.find((c) => c.key === task.status);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl"
        role="dialog"
        aria-modal="true"
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 className="text-lg font-semibold">{task.title}</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="rounded-md px-2 py-1 text-xl leading-none text-slate-500 hover:bg-slate-100"
          >
            ×
          </button>
        </div>

        <div className="mb-4 flex flex-wrap items-center gap-2 text-xs">
          <span className="flex items-center gap-1.5 rounded-md bg-slate-100 px-2 py-0.5 font-semibold">
            <span className={`h-2 w-2 rounded-full ${column?.dot}`} />
            {column?.label}
          </span>
          <span className={`rounded-md px-2 py-0.5 font-bold ${priorityStyle[task.priority]}`}>{task.priority}</span>
        </div>

        {task.description && <p className="mb-4 text-sm text-slate-600">{task.description}</p>}

        {task.status === 'BLOCKED' && task.blockedReason && (
          <p className="mb-4 rounded bg-red-50 px-3 py-2 text-sm text-red-700">Blocked: {task.blockedReason}</p>
        )}

        <dl className="mb-5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt className="text-slate-500">Project</dt>
          <dd>{task.projectName}</dd>
          <dt className="text-slate-500">Due</dt>
          <dd>{String(task.dueDate).slice(0, 10)}</dd>
          <dt className="text-slate-500">Assigned to</dt>
          <dd>{task.assignee ? task.assignee.name : 'Unassigned'}</dd>
        </dl>

        <div className="flex justify-end gap-3">
          <button onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2 text-sm hover:bg-slate-50">
            Close
          </button>
          <Link
            to={`/projects/${task.projectId}`}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Open project
          </Link>
        </div>
      </div>
    </div>
  );
}