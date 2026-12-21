import { Link } from 'react-router-dom';
import { statusLabel, statusStyle, priorityStyle, daysLeftText } from './projectUi.js';

// one project as a card: name, status, a progress bar and the end date
export default function ProjectCard({ project, index = 0 }) {
  const done = project.progress === 100;
  return (
    <Link
      to={`/projects/${project._id}`}
      style={{ animationDelay: `${index * 60}ms` }}
      className="lift grid content-between gap-4 rounded-xl border border-slate-200 bg-white p-5"
    >
      <div>
        <div className="mb-2 flex items-start justify-between gap-2">
          <h2 className="truncate font-semibold">{project.name}</h2>
          <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusStyle[project.status]}`}>
            {statusLabel[project.status]}
          </span>
        </div>
        {project.description && <p className="line-clamp-2 text-sm text-slate-500">{project.description}</p>}
      </div>

      <div className="grid gap-1.5">
        <div className="flex justify-between text-sm">
          <span className="text-slate-500">Progress</span>
          <b className={done ? 'text-green-700' : ''}>{project.progress}%</b>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-slate-200">
          <div
            className={`h-full rounded-full ${done ? 'bg-green-600' : 'bg-indigo-600'}`}
            style={{ width: `${project.progress}%` }}
          />
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-500">
        <span className={`rounded-md px-2 py-0.5 font-bold ${priorityStyle[project.priority]}`}>{project.priority}</span>
        <span>{daysLeftText(project.endDate)}</span>
      </div>
    </Link>
  );
}
