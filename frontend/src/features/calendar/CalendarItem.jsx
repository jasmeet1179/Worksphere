import { Link } from 'react-router-dom';
import { COLUMNS } from '../tasks/taskUi.js';

export function TaskChip({ task, today, onOpen }) {
  const column = COLUMNS.find((c) => c.key === task.status);
  const day = String(task.dueDate).slice(0, 10);
  const overdue = task.status !== 'DONE' && day < today;

  return (
    <button
      onClick={() => onOpen(task)}
      title={`${task.title} (${task.projectName})`}
      className={`flex w-full items-center gap-1.5 truncate rounded bg-slate-100 px-1.5 py-1 text-left text-xs hover:bg-slate-200 ${
        overdue ? 'text-red-700' : 'text-slate-800'
      } ${task.status === 'DONE' ? 'line-through opacity-60' : ''}`}
    >
      <span className={`h-2 w-2 shrink-0 rounded-full ${column?.dot}`} />
      <span className="truncate">{task.title}</span>
    </button>
  );
}

export function DeadlineChip({ deadline }) {
  return (
    <Link
      to={`/projects/${deadline.id}`}
      title={`Project deadline: ${deadline.name}`}
      className="block truncate rounded bg-purple-100 px-1.5 py-1 text-xs font-semibold text-purple-800 hover:bg-purple-200"
    >
      Deadline: {deadline.name}
    </Link>
  );
}